// URXO Drawing Engine — drawings are anchored to absolute market time and price.
// Logical indexes are calculated for the currently displayed timeframe only.

function logicalAtTime(data, time) {
  if (!data?.length || !Number.isFinite(time)) return null;
  let lo = 0, hi = data.length - 1;
  if (time <= data[0].time) {
    const next = data[1];
    if (!next) return 0;
    const span = next.time - data[0].time;
    return span > 0 ? (time - data[0].time) / span : 0;
  }
  if (time >= data[hi].time) {
    const prev = data[Math.max(0, hi - 1)];
    const span = data[hi].time - prev.time;
    return span > 0 ? hi + (time - data[hi].time) / span : hi;
  }
  while (lo <= hi) {
    const mid = (lo + hi) >> 1;
    if (data[mid].time === time) return mid;
    if (data[mid].time < time) lo = mid + 1;
    else hi = mid - 1;
  }
  const left = Math.max(0, hi), right = Math.min(data.length - 1, lo);
  const span = data[right].time - data[left].time;
  if (!span) return left;
  return left + (time - data[left].time) / span;
}

export function createChartAnchor({ chart, series, point, timeframeSeconds, data: sourceData }) {
  if (!chart || !series || !point) return null;
  const logical = chart.timeScale().coordinateToLogical(point.x);
  if (!Number.isFinite(logical)) return null;
  const data = sourceData?.length ? sourceData : series.data();
  if (!data.length) return null;
  const price = series.coordinateToPrice(point.y);
  if (!Number.isFinite(price)) return null;

  // Keep the full logical coordinate: the empty chart area to the right of
  // the latest candle is a valid drawing surface, just like on TradingView.
  // Extrapolate its timestamp from the last available candle interval.
  const lastIndex = data.length - 1;
  let time;
  if (logical > lastIndex) {
    const previous = data[Math.max(0, lastIndex - 1)];
    const interval = lastIndex > 0
      ? data[lastIndex].time - previous.time
      : timeframeSeconds;
    time = data[lastIndex].time + (logical - lastIndex) * Math.max(1, interval || timeframeSeconds || 60);
  } else if (logical < 0) {
    const next = data[1];
    const interval = next ? next.time - data[0].time : (timeframeSeconds || 60);
    time = data[0].time + logical * Math.max(1, interval || timeframeSeconds || 60);
  } else {
    // Preserve sub-candle position instead of snapping to the nearest bar.
    // This prevents a small horizontal jump when projecting onto another TF.
    const leftIndex = Math.floor(logical);
    const rightIndex = Math.min(lastIndex, leftIndex + 1);
    const fraction = logical - leftIndex;
    time = data[leftIndex].time +
      (data[rightIndex].time - data[leftIndex].time) * fraction;
  }
  if (!Number.isFinite(time)) return null;

  // Store timestamp + price as the permanent anchor; logical is only a local cache.
  return { time, logical, price };
}

export function projectAnchor({ chart, series, anchor, data: sourceData }) {
  if (!chart || !series || !anchor || !Number.isFinite(anchor.price)) return null;
  const data = sourceData?.length ? sourceData : series.data();
  const logical = logicalAtTime(data, anchor.time);
  if (!Number.isFinite(logical)) return null;
  const x = chart.timeScale().logicalToCoordinate(logical);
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
