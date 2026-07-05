export function needsWebSearch(text: string) {
  const keywords = [
    "today",
    "latest",
    "news",
    "weather",
    "world cup",
    "football",
    "soccer",
    "current",
    "breaking",
    "stock",
    "exchange rate",
    "price",
    "this week",
    "yesterday",
    "tomorrow",
  ];

  const lower = text.toLowerCase();

  return keywords.some(keyword => lower.includes(keyword));
}