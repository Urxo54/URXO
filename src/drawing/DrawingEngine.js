// URXO Drawing Engine — chart-independent drawing primitives.
// Drawings are stored in logical candle coordinates + price, never screen pixels.

export function createChartAnchor({ chart, series, point, timeframeSeconds }) {
  if (!chart || !series || !point) return null;
  const logical = chart.timeScale().coordinateToLogical(point.x);
  if (!Number.isFinite(logical)) return null;

  const data = series.data();
  const index = Math.max(0, Math.round(logical));
  const last = data[data.length - 1];
  const previous = data[data.length - 2];
  const interval =
    previous && typeof last?.time === 'number' && typeof previous.time === 'number'
      ? Math.max(1, last.time - previous.time)
      : timeframeSeconds;

  const time =
    index < data.length
      ? data[index]?.time
      : last?.time + Math.max(0, index - (data.length - 1)) * interval;
  const price = series.coordinateToPrice(point.y);

  if (time == null || !Number.isFinite(price)) return null;
  return { time, logical, price };
}

export function projectAnchor({ chart, series, anchor }) {
  if (!chart || !series || !anchor) return null;
  if (!Number.isFinite(anchor.logical) || !Number.isFinite(anchor.price)) return null;

  const x = chart.timeScale().logicalToCoordinate(anchor.logical);
  const y = series.priceToCoordinate(anchor.price);
  return Number.isFinite(x) && Number.isFinite(y) ? { x, y } : null;
}

export function projectDrawings({ chart, series, drawings }) {
  return drawings
    .map((drawing) => ({
      drawing,
      points: drawing.points.map((anchor) => projectAnchor({ chart, series, anchor })),
    }))
    .filter((item) => item.points.length && item.points.every(Boolean));
}

// Distance from a pointer to a rendered segment, used by selection/hit-testing.
export function distanceToSegment(pointer, start, end) {
  const dx = end.x - start.x;
  const dy = end.y - start.y;
  const lengthSquared = dx * dx + dy * dy;
  if (!lengthSquared) return Math.hypot(pointer.x - start.x, pointer.y - start.y);
  const t = Math.max(0, Math.min(1, ((pointer.x - start.x) * dx + (pointer.y - start.y) * dy) / lengthSquared));
  return Math.hypot(pointer.x - (start.x + t * dx), pointer.y - (start.y + t * dy));
}
