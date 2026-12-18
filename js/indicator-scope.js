// Exclusions live on each card (card-scoped pluginData). The board-scoped
// pluginData of a Power-Up has a single ~8 KB budget shared by snapshots,
// settings and panels; once it is full every new board key is rejected, which
// is why storing one key per excluded card there silently stopped working.
export const CARD_EXCLUSION_KEY = 'leadTimeIndicatorExcluded';

// Legacy format (one board key per card). Still read so nothing is lost, and
// migrated to the card scope by the dashboard on load.
export const EXCLUSION_PREFIX = 'indicatorExcluded_';
export function exclusionIds(boardData) {
  return new Set(Object.keys(boardData || {}).filter(key =>
    key.startsWith(EXCLUSION_PREFIX) && boardData[key] === true
  ).map(key => key.slice(EXCLUSION_PREFIX.length)));
}
// Every legacy key, including the `false` ones that only occupy board space.
export function legacyExclusionKeys(boardData) {
  return Object.keys(boardData || {}).filter(key => key.startsWith(EXCLUSION_PREFIX));
}

// Reads the flag from REST cards fetched with `pluginData=true`. Malformed
// values from any Power-Up are ignored instead of breaking the load.
export function flaggedCardIds(restCards) {
  const ids = new Set();
  for (const card of restCards || []) {
    for (const entry of card.pluginData || []) {
      if (entry.access !== 'shared' || typeof entry.value !== 'string') continue;
      if (entry.value.indexOf(CARD_EXCLUSION_KEY) === -1) continue;
      try {
        if (JSON.parse(entry.value)[CARD_EXCLUSION_KEY] === true) ids.add(card.id);
      } catch (e) { /* not ours or corrupted: ignore */ }
    }
  }
  return ids;
}

// Keep the complete source alongside the scoped view so exclusion is reversible.
export function scopeIndicatorData(data, excluded) {
  const allCards = data.allCards || data.cards || [];
  const allArchived = data.allArchived || data.archived || [];
  const allThroughput = data.allThroughput || data.throughput || {};
  const throughput = { ...allThroughput };
  for (const card of allCards) {
    if (!excluded.has(card.id)) continue;
    const contribution = (data.throughputByCard || {})[card.id] || {};
    for (const [stage, count] of Object.entries(contribution)) {
      throughput[stage] = Math.max(0, (throughput[stage] || 0) - count);
    }
  }
  return {
    ...data, allCards, allArchived, allThroughput, throughput,
    cards: allCards.filter(card => !excluded.has(card.id)),
    archived: allArchived.filter(card => !excluded.has(card.id))
  };
}
