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

  // Resolve the saved timestamp against the active timeframe's actual bars.
  // timeToIndex is not part of Lightweight Charts' public API, so find the
  // nearest timestamp in the supplied series data and convert that bar to x.
  let lo = 0, hi = data.length - 1;
  while (lo <= hi) {
    const mid = (lo + hi) >> 1;
    if (data[mid].time === anchor.time) {
      lo = mid;
      hi = mid;
      break;
    }
    if (data[mid].time < anchor.time) lo = mid + 1;
    else hi = mid - 1;
  }

  let x = null;
  const rightIndex = Math.max(0, Math.min(data.length - 1, lo));
  const leftIndex = Math.max(0, Math.min(data.length - 1, hi));
  const nearestIndex = Math.abs(data[rightIndex].time - anchor.time) <
    Math.abs(data[leftIndex].time - anchor.time) ? rightIndex : leftIndex;

  if (anchor.time <= data[data.length - 1].time) {
    // Historical anchors snap to the nearest candle on the new timeframe.
    x = timeScale.timeToCoordinate(data[nearestIndex].time);
  } else {
    // Keep drawings placed in the empty future area to the right of history.
    const lastIndex = data.length - 1;
    const lastTime = data[lastIndex].time;
    const interval = intervalAround(data, lastIndex, 60);
    const logical = lastIndex + (anchor.time - lastTime) / interval;
    x = timeScale.logicalToCoordinate(logical);
  }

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
