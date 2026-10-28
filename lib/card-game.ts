export const gameRanks = ['A', '2', '3', '4', '5', '6', '7', '8', '9', '10', 'J', 'Q', 'K'] as const;
export const gameSuits = ['spades', 'hearts', 'clubs', 'diamonds'] as const;
export type GameSuit = typeof gameSuits[number];
// completed records historical game completion, independent of a later replay order.
export type SuitProgress = { position: number; flipped: boolean; order: string[]; completed: boolean; stage: 'explore' | 'arrange' };
export type GameProgress = { version: 1; suits: Partial<Record<GameSuit, SuitProgress>> };
export function newSuitProgress(): SuitProgress { return { position: 0, flipped: false, order: [], completed: false, stage: 'explore' }; }
export function shuffledRanks(random = Math.random): string[] {
  const result: string[] = [...gameRanks];
  for (let i = result.length - 1; i > 0; i--) { const j = Math.floor(random() * (i + 1)); [result[i], result[j]] = [result[j], result[i]]; }
  // A challenge should not begin already solved.
  if (isCorrectOrder(result)) [result[0], result[1]] = [result[1], result[0]];
  return result;
}
export function isRankOrder(value: unknown): value is string[] { return Array.isArray(value) && value.length === 13 && new Set(value).size === 13 && value.every(rank => gameRanks.includes(rank as typeof gameRanks[number])); }
export function isCorrectOrder(order: readonly string[]) { return order.length === 13 && order.every((rank, i) => rank === gameRanks[i]); }
export function swapCards(order: string[], from: number, to: number) {
  if (!isRankOrder(order) || !Number.isInteger(from) || !Number.isInteger(to) || from < 0 || to < 0 || from > 12 || to > 12) return order;
  const next = [...order]; [next[from], next[to]] = [next[to], next[from]]; return next;
}
export function readProgress(raw: string | null): GameProgress {
  const clean: GameProgress = { version: 1, suits: {} };
  try {
    const data = JSON.parse(raw || 'null'); if (data?.version !== 1) return clean;
    for (const suit of gameSuits) {
      const item = data.suits?.[suit]; if (!item || !Number.isInteger(item.position) || item.position < 0 || item.position > 12) continue;
      const order = isRankOrder(item.order) ? item.order : [];
      clean.suits[suit] = { position: item.position, flipped: item.flipped === true, order, completed: item.completed === true && order.length === 13, stage: item.stage === 'arrange' && order.length === 13 ? 'arrange' : 'explore' };
    }
  } catch { /* Malformed or unavailable device storage starts a fresh game. */ }
  return clean;
}
export function progressStorageKey(learnerId: string) { return `care-companion:card-game:v1:${learnerId}`; }
