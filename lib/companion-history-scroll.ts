/** Called before paint; browser anchoring is disabled to avoid double adjustment. */
export function restorePrependedScroll(element: { scrollHeight: number; scrollTop: number }, previous: { height: number; top: number }) {
  element.scrollTop = previous.top + element.scrollHeight - previous.height;
}
