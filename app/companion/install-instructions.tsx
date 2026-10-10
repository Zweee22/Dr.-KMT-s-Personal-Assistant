export default function InstallInstructions() {
  return <details className="mt-6 rounded-xl border border-stone-200 bg-[#f7f1e6] p-4 text-lg leading-relaxed text-stone-800">
    <summary className="min-h-12 cursor-pointer font-medium focus-visible:outline-2">Add Care Companion to your iPhone</summary>
    <ol className="mt-3 list-decimal space-y-3 pl-6">
      <li>Open your caregiver’s pairing link in Safari.</li>
      <li>Tap Share, then Add to Home Screen. If shown, turn on Open as Web App, then tap Add.</li>
      <li>Open Care Companion from its Home Screen icon before entering your PIN.</li>
      <li>If asked, open your caregiver’s pairing link in the installed app, then enter your PIN.</li>
    </ol>
    <p className="mt-3">Safari and the installed app may use separate sessions. Links may open in Safari rather than the installed app. Your caregiver can help you copy the link into the installed app.</p>
  </details>;
}
