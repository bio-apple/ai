/** 开源精选的两层名单：方向名单可以更长，全部方向和站外表面只用前 3 条。 */
export const OSS_DIRECTION_PREVIEW = 3;

export function isOssPreviewItem(item) {
  const rank = Number(item?.rank);
  if (!Number.isFinite(rank) || rank <= 0) return true;
  return rank <= OSS_DIRECTION_PREVIEW;
}

export function ossDirectionCount(items, category) {
  return (items || []).filter((item) => item?.category === category).length;
}

/** 「全部方向」旁的数字：每个方向只数前 3 条。 */
export function ossPreviewCount(items, order = []) {
  const list = items || [];
  const present = new Set(list.map((item) => item?.category).filter(Boolean));
  const known = order.filter((cat) => present.has(cat));
  const extra = [...present].filter((cat) => !order.includes(cat));
  return [...known, ...extra].reduce(
    (sum, cat) => sum + Math.min(OSS_DIRECTION_PREVIEW, ossDirectionCount(list, cat)),
    0,
  );
}

/** 全部方向取每方向前 3 条（沿用已排好的顺序）；点进方向则整份方向名单。 */
export function ossVisibleItems(items, category, order = []) {
  const list = Array.isArray(items) ? items : [];
  if (category && category !== 'all') {
    return list.filter((item) => item?.category === category);
  }
  const groups = new Map();
  for (const cat of order) groups.set(cat, []);
  for (const item of list) {
    const cat = item?.category || 'other';
    if (!groups.has(cat)) groups.set(cat, []);
    groups.get(cat).push(item);
  }
  const out = [];
  for (const rows of groups.values()) {
    if (!rows.length) continue;
    out.push(...rows.slice(0, OSS_DIRECTION_PREVIEW));
  }
  return out;
}
