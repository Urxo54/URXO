// Drawing anchors follow TradingView's time/price model.
// A drawing point is snapped to an actual bar time when it is created.
// When the timeframe changes, that timestamp is mapped to the nearest bar
// on the new time scale (rather than interpolated between unrelated bars).

function asUnixTime(value) {
  if (typeof value === 'number' && Number.isFinite(value)) return value;
  if (value && typeof value === 'object' && Number.isFinite(value.timestamp)) return value.timestamp;
  return null;
}

function intervalAround(data, index, fallback) {
  if (!data?.length) return Math.max(1, fallback || 60);
  const i = Math.max(0, Math.min(data.length - 1, index));
  const before = data[i - 1];
  const after = data[i + 1];
  const span = before ? data[i].time - before.time : (after ? after.time - data[i].time : 0);
  return Math.max(1, span || fallback || 60);
}

export function createChartAnchor({ chart, series, point, timeframeSeconds, data: sourceData }) {
  if (!chart || !series || !point) return null;
  const timeScale = chart.timeScale();
  const data = sourceData?.length ? sourceData : series.data();
  if (!data.length) return null;

  const logical = timeScale.coordinateToLogical(point.x);
  if (!Number.isFinite(logical)) return null;

  // Lightweight Charts returns the time of the bar under the pointer.
  // This is the same snap-to-bar behavior documented by TradingView drawings.
  let time = asUnixTime(timeScale.coordinateToTime(point.x));

  // The blank area after the final candle remains a valid drawing surface.
  // There is no bar there, so extrapolate only for that explicit future area.
  if (!Number.isFinite(time)) {
    const lastIndex = data.length - 1;
    const nearestIndex = Math.max(0, Math.min(lastIndex, Math.round(logical)));
    const interval = intervalAround(data, nearestIndex, timeframeSeconds);
    const baseTime = logical > lastIndex
      ? data[lastIndex].time
      : data[0].time;
    const baseIndex = logical > lastIndex ? lastIndex : 0;
    time = baseTime + (logical - baseIndex) * interval;
  }

  const price = series.coordinateToPrice(point.y);
  if (!Number.isFinite(time) || !Number.isFinite(price)) return null;
  return { time, logical, price };
}

export function projectAnchor({ chart, series, anchor, data: sourceData }) {
  if (!chart || !series || !anchor || !Number.isFinite(anchor.time) || !Number.isFinite(anchor.price)) return null;
  const timeScale = chart.timeScale();
  const data = sourceData?.length ? sourceData : series.data();
  if (!data.length) return null;

  // Keep the original timestamp exact. If this timeframe has no bar at that
  // timestamp, project fractionally between surrounding bars instead of
  // snapping to a nearby candle and shifting the drawing on every TF change.
  let lo = 0;
  let hi = data.length - 1;
  while (lo <= hi) {
    const mid = (lo + hi) >> 1;
    if (data[mid].time < anchor.time) lo = mid + 1;
    else hi = mid - 1;
  }

  let logical;
  if (lo < data.length && data[lo].time === anchor.time) {
    logical = lo;
  } else if (lo <= 0) {
    logical = (anchor.time - data[0].time) / intervalAround(data, 0, 60);
  } else if (lo >= data.length) {
    const lastIndex = data.length - 1;
    logical = lastIndex + (anchor.time - data[lastIndex].time) / intervalAround(data, lastIndex, 60);
  } else {
    const left = lo - 1;
    const right = lo;
    const span = data[right].time - data[left].time;
    const fraction = span > 0 ? (anchor.time - data[left].time) / span : 0;
    logical = left + fraction;
  }

  const x = timeScale.logicalToCoordinate(logical);
  const y = series.priceToCoordinate(anchor.price);
  return Number.isFinite(x) && Number.isFinite(y) ? { x, y } : null;
}

export function projectDrawings({ chart, series, drawings, data }) {
  return drawings.map((drawing) => ({
    drawing,
    points: drawing.points.map((anchor) => projectAnchor({ chart, series, anchor, data })),
  })).filter((item) => item.points.length && item.points.every(Boolean));
}

export function distanceToSegment(pointer, start, end) {
  const dx = end.x - start.x, dy = end.y - start.y;
  const lengthSquared = dx * dx + dy * dy;
  if (!lengthSquared) return Math.hypot(pointer.x - start.x, pointer.y - start.y);
  const t = Math.max(0, Math.min(1, ((pointer.x - start.x) * dx + (pointer.y - start.y) * dy) / lengthSquared));
  return Math.hypot(pointer.x - (start.x + t * dx), pointer.y - (start.y + t * dy));
}
