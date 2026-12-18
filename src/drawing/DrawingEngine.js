// Drawings use continuous time/price anchors, never candle-snapped anchors.
// The source candles translate between chart X coordinates and timestamps.
// The saved timestamp and price are never rounded or rewritten.

function intervalFor(data, index, fallback, timeframe) {
  if (!data?.length) return Math.max(1, fallback || 60);
  const i = Math.max(0, Math.min(data.length - 1, index));
  const time = data[i].time;

  // Calendar month length must be calculated from the actual month,
  // not approximated as 30 days.
  if (timeframe === 'MN1') {
    const d = new Date(time * 1000);
    return (Date.UTC(d.getUTCFullYear(), d.getUTCMonth() + 1, 1)
      - Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), 1)) / 1000;
  }
  if (Number.isFinite(fallback) && fallback > 0) return fallback;

  const before = data[i - 1];
  const after = data[i + 1];
  const span = before ? time - before.time : (after ? after.time - time : 0);
  return Math.max(1, span || 60);
}

function timeAtLogical(data, logical, fallback, timeframe) {
  if (!data?.length || !Number.isFinite(logical)) return null;
  const last = data.length - 1;

  // A click on the chart belongs to the nearest candle. This is the same
  // time anchor on every timeframe; do not interpolate through weekends
  // or other gaps between real market candles.
  if (logical >= 0 && logical <= last) {
    return data[Math.max(0, Math.min(last, Math.round(logical)))].time;
  }
  if (logical < 0) {
    return data[0].time + logical * intervalFor(data, 0, fallback, timeframe);
  }
  return data[last].time + (logical - last) * intervalFor(data, last, fallback, timeframe);
}

export function createChartAnchor({ chart, series, point, timeframeSeconds, timeframe, data: sourceData }) {
  if (!chart || !series || !point) return null;
  const timeScale = chart.timeScale();
  const data = sourceData?.length ? sourceData : series.data();
  if (!data.length) return null;

  const logical = timeScale.coordinateToLogical(point.x);
  if (!Number.isFinite(logical)) return null;

  const time = timeAtLogical(data, logical, timeframeSeconds, timeframe);
  const price = series.coordinateToPrice(point.y);
  if (!Number.isFinite(time) || !Number.isFinite(price)) return null;
  return { time, price };
}

export function projectAnchor({ chart, series, anchor, data: sourceData, timeframeSeconds, timeframe }) {
  if (!chart || !series || !anchor || !Number.isFinite(anchor.time) || !Number.isFinite(anchor.price)) return null;
  const timeScale = chart.timeScale();
  const data = sourceData?.length ? sourceData : series.data();
  if (!data.length) return null;

  // Find the fractional logical position for the exact saved timestamp.
  // Crucially, use the active timeframe interval when only one visible bar
  // exists; otherwise a future anchor would incorrectly default to 60 seconds.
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
    logical = (anchor.time - data[0].time) / intervalFor(data, 0, timeframeSeconds, timeframe);
  } else if (lo >= data.length) {
    const lastIndex = data.length - 1;
    logical = lastIndex + (anchor.time - data[lastIndex].time) / intervalFor(data, lastIndex, timeframeSeconds, timeframe);
  } else {
    const left = lo - 1;
    const right = lo;
    const interval = intervalFor(data, left, timeframeSeconds, timeframe);
    logical = left + (anchor.time - data[left].time) / interval;
  }

  const x = timeScale.logicalToCoordinate(logical);
  const y = series.priceToCoordinate(anchor.price);
  return Number.isFinite(x) && Number.isFinite(y) ? { x, y } : null;
}

export function projectDrawings({ chart, series, drawings, data, timeframeSeconds }) {
  return drawings.map((drawing) => ({
    drawing,
    points: drawing.points.map((anchor) => projectAnchor({
      chart, series, anchor, data, timeframeSeconds, timeframe,
    })),
  })).filter((item) => item.points.length && item.points.every(Boolean));
}

export function distanceToSegment(pointer, start, end) {
  const dx = end.x - start.x, dy = end.y - start.y;
  const lengthSquared = dx * dx + dy * dy;
  if (!lengthSquared) return Math.hypot(pointer.x - start.x, pointer.y - start.y);
  const t = Math.max(0, Math.min(1, ((pointer.x - start.x) * dx + (pointer.y - start.y) * dy) / lengthSquared));
  return Math.hypot(pointer.x - (start.x + t * dx), pointer.y - (start.y + t * dy));
}
