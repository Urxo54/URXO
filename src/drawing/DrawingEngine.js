// Drawing anchors are absolute UTC timestamps and exact prices.
// Mapping always uses the complete timeframe history. The chart displays only
// the replay prefix, but its logical indexes are the same as the full history.
// This also gives drawings in the blank right side a stable future time slot.

function intervalFor(data, index, fallback, timeframe) {
  if (!data?.length) return Math.max(1, fallback || 60);
  const i = Math.max(0, Math.min(data.length - 1, index));
  const time = data[i].time;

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
  if (logical < 0) {
    return data[0].time + logical * intervalFor(data, 0, fallback, timeframe);
  }
  if (logical > last) {
    return data[last].time + (logical - last) * intervalFor(data, last, fallback, timeframe);
  }

  const left = Math.floor(logical);
  const fraction = logical - left;
  if (fraction === 0 || left === last) return data[left].time;

  // A logical step is one actual chart bar. Interpolate timestamps only
  // inside that one slot, so weekends/session gaps never add extra slots.
  return data[left].time + (data[left + 1].time - data[left].time) * fraction;
}

export function createChartAnchor({ chart, series, point, timeframeSeconds, timeframe, data: sourceData }) {
  if (!chart || !series || !point) return null;
  const data = sourceData?.length ? sourceData : series.data();
  if (!data.length) return null;

  const logical = chart.timeScale().coordinateToLogical(point.x);
  if (!Number.isFinite(logical)) return null;

  const time = timeAtLogical(data, logical, timeframeSeconds, timeframe);
  const price = series.coordinateToPrice(point.y);
  if (!Number.isFinite(time) || !Number.isFinite(price)) return null;
  return { time, price };
}

export function projectAnchor({ chart, series, anchor, data: sourceData, timeframeSeconds, timeframe }) {
  if (!chart || !series || !anchor || !Number.isFinite(anchor.time) || !Number.isFinite(anchor.price)) return null;
  const data = sourceData?.length ? sourceData : series.data();
  if (!data.length) return null;

  // Find the bar slot for this timestamp in the COMPLETE timeframe history.
  // The visible chart is a prefix of this same array, so indexes line up.
  let lo = 0;
  let hi = data.length;
  while (lo < hi) {
    const mid = (lo + hi) >> 1;
    if (data[mid].time < anchor.time) lo = mid + 1;
    else hi = mid;
  }

  let logical;
  if (lo < data.length && data[lo].time === anchor.time) {
    logical = lo;
  } else if (lo === 0) {
    logical = (anchor.time - data[0].time) / intervalFor(data, 0, timeframeSeconds, timeframe);
  } else if (lo >= data.length) {
    const last = data.length - 1;
    logical = last + (anchor.time - data[last].time) / intervalFor(data, last, timeframeSeconds, timeframe);
  } else {
    const left = lo - 1;
    const span = data[lo].time - data[left].time;
    const fraction = span > 0 ? (anchor.time - data[left].time) / span : 0;
    logical = left + fraction;
  }

  const x = chart.timeScale().logicalToCoordinate(logical);
  const y = series.priceToCoordinate(anchor.price);
  return Number.isFinite(x) && Number.isFinite(y) ? { x, y } : null;
}

export function projectDrawings({ chart, series, drawings, data, timeframeSeconds, timeframe }) {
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
