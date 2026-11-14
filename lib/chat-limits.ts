/** Longest new message accepted (characters). The learner UI enforces the same limit. */
export const MAX_MESSAGE_CHARS = 4_000;
/** Model-input budget for prior turns: each turn is clipped, and only the newest turns that fit are sent. */
const HISTORY_ITEM_CHARS = 4_000;
const HISTORY_CHAR_BUDGET = 24_000;

type HistoryTurn = { role: string; content: string };

/** Newest-first character budget so cost stays bounded however long the stored history is. */
export function budgetModelHistory<T extends HistoryTurn>(history: T[]): { role: "user" | "assistant"; content: string }[] {
  const selected: { role: "user" | "assistant"; content: string }[] = [];
  let used = 0;
  for (let index = history.length - 1; index >= 0; index -= 1) {
    const content = history[index].content.slice(0, HISTORY_ITEM_CHARS);
    if (used + content.length > HISTORY_CHAR_BUDGET) break;
    used += content.length;
    selected.unshift({ role: history[index].role === "user" ? "user" : "assistant", content });
  }
  return selected;
}
