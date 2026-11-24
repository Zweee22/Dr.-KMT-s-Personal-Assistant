/** Question/answer history stays inside the existing bounded clarification string. */
export const CLARIFICATION_CHARS = 1000;
type Turn = { question: string; answer: string };
type Context = { prior: string; turns: Turn[] };

function readContext(value: string): Context | null {
  try {
    const parsed = JSON.parse(value);
    if (!parsed || typeof parsed !== "object" || typeof parsed.prior !== "string" || !Array.isArray(parsed.turns)
      || !parsed.turns.every((turn: Turn) => turn && typeof turn.question === "string" && typeof turn.answer === "string")) return null;
    return parsed;
  } catch { return null; }
}

export function appendClarification(context: string, question: string, answer: string): string | null {
  if (context.length > CLARIFICATION_CHARS || !question.trim() || !answer.trim()) return null;
  const previous = readContext(context) ?? { prior: context.trim(), turns: [] };
  const turn = { question: question.trim(), answer: answer.trim() };
  const sameQuestion = (entry: Turn) => entry.question.toLowerCase() === turn.question.toLowerCase();
  if (previous.turns.some(entry => sameQuestion(entry) && entry.answer === turn.answer)) return context;
  // A correction replaces the old answer, rather than asserting both answers as facts.
  const next = JSON.stringify({ prior: previous.prior, turns: [...previous.turns.filter(entry => !sameQuestion(entry)), turn] });
  return next.length <= CLARIFICATION_CHARS ? next : null;
}

/** Lexical reviewed matching cannot interpret a contextual Yes/No decision. */
export function hasClarificationTurns(context: string): boolean {
  return Boolean(readContext(context)?.turns.length);
}

/** Questions and bare binary answers never become lexical device/location/routing facts. */
export function clarificationAnswers(context: string): string {
  const parsed = readContext(context);
  if (!parsed) return /^[\s]*[\[{]/.test(context) ? "" : context;
  return [parsed.prior, ...parsed.turns.map(turn => turn.answer)]
    .filter(value => !/^(?:yes|no|not sure|unknown|i don't know|ဟုတ်ကဲ့|ဟုတ်|မဟုတ်ပါ|မဟုတ်|ရှိသည်|မရှိပါ)[.!?\s]*$/iu.test(value.trim()))
    .filter(Boolean).join("\n");
}
