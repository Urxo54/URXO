// Drawings use continuous time/price anchors, never candle-snapped anchors.
// The source candles are used only to translate between chart X coordinates
// and timestamps. The stored timestamp itself is never rounded or rewritten.

function intervalAround(data, index, fallback) {
  if (!data?.length) return Math.max(1, fallback || 60);
  const i = Math.max(0, Math.min(data.length - 1, index));
  const before = data[i - 1];
  const after = data[i + 1];
  const span = before ? data[i].time - before.time : (after ? after.time - data[i].time : 0);
  return Math.max(1, span || fallback || 60);
}

function timeAtLogical(data, logical, fallback) {
  if (!data?.length || !Number.isFinite(logical)) return null;
  const last = data.length - 1;
  if (logical < 0) return data[0].time + logical * intervalAround(data, 0, fallback);
  if (logical > last) return data[last].time + (logical - last) * intervalAround(data, last, fallback);

  const left = Math.floor(logical);
  const fraction = logical - left;
  if (fraction === 0 || left === last) return data[left].time;
  return data[left].time + (data[left + 1].time - data[left].time) * fraction;
}

export function createChartAnchor({ chart, series, point, timeframeSeconds, data: sourceData }) {
  if (!chart || !series || !point) return null;
  const timeScale = chart.timeScale();
  const data = sourceData?.length ? sourceData : series.data();
  if (!data.length) return null;

  // coordinateToLogical preserves fractional X positions between bars.
  // Convert that fraction to continuous time; do not call coordinateToTime,
  // because Lightweight Charts returns the time of a nearby actual bar.
  const logical = timeScale.coordinateToLogical(point.x);
  if (!Number.isFinite(logical)) return null;

  const time = timeAtLogical(data, logical, timeframeSeconds);
  const price = series.coordinateToPrice(point.y);
  if (!Number.isFinite(time) || !Number.isFinite(price)) return null;
  return { time, price };
}

export function projectAnchor({ chart, series, anchor, data: sourceData }) {
  if (!chart || !series || !anchor || !Number.isFinite(anchor.time) || !Number.isFinite(anchor.price)) return null;
  const timeScale = chart.timeScale();
  const data = sourceData?.length ? sourceData : series.data();
  if (!data.length) return null;

  // Find the fractional logical position for the exact saved timestamp.
  // This interpolates between bars without changing the saved timestamp.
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
