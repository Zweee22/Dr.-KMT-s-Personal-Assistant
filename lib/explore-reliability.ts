import type { ExploreRequest, GuideContent } from './explore';

type Language = 'en' | 'my';
// Conservative lexical routing, not a general intent/safety classifier. It covers
// common English/Burmese commerce requests and deliberately excludes 'order files'
// and 'read a book'. Other wordings remain a documented coverage limitation.
export function consequentialKind(text: string): 'payment' | 'transaction' | null {
  if (/\b(?:pay|payment|checkout|purchase|transaction|transfer money|buy online|buy something online)\b|ငွေပေး|ငွေချေ|ငွေလွှဲ/u.test(text.toLowerCase())) return 'payment';
  if (/\bbooking\b|\bbook\s+(?:(?:an?|the|my)\s+)?(?:online\s+)?(?:appointment|flight|ticket|hotel|room|table|taxi|ride)|\border(?:ing)?\s+(?:(?:an?|the|my|some)\s+)?(?:food|meal|groceries|items|products)|ဘွတ်ကင်|ကြိုတင်မှာ|အစားအစာမှာ/u.test(text.toLowerCase())) return 'transaction';
  return null;
}
export function consequentialSafeguards(text: string, language: Language) {
  const kind = consequentialKind(text);
  if (!kind) return null;
  const first = language === 'my'
    ? 'အတည်မပြုမီ လက်ခံသူ၊ ပစ္စည်း/ဝန်ဆောင်မှု၊ ရက်စွဲ၊ စုစုပေါင်းနှင့် အပိုကြေးကို စစ်ပါ။ ကိုယ်ရေးအချက်အလက်ကို ယုံကြည်ရသော ဝန်ဆောင်မှု၏ ဖောင်တွင်သာ ထည့်ပါ။ မက်ဆေ့ချ်၊ ဖုန်း သို့မဟုတ် Care Companion တွင် မပေးပါနှင့်။'
    : 'Before confirming, check the recipient, item/service, dates, total and fees. Enter sensitive details only in legitimate service forms, not messages, calls or Care Companion.';
  const payment = kind === 'payment';
  const entry = payment ? first : (language === 'my'
    ? 'အတည်မပြုမီ ဝန်ဆောင်မှု၊ ရက်စွဲ၊ စုစုပေါင်းနှင့် အပိုကြေးရှိပါက စစ်ပါ။ လိုအပ်သောအချက်အလက်ကို ဝန်ဆောင်မှု၏ တရားဝင်နည်းလမ်းမှသာ ပေးပါ။ မမျှော်လင့်ထားသော ဖုန်းခေါ်သူ သို့မဟုတ် မက်ဆေ့ချ်ကို မပေးပါနှင့်။'
    : 'Before confirming, check the service, dates and any total or fees. Give necessary details through the service’s official channel, not unexpected callers or messages.');
  const trust = payment ? (language === 'my'
    ? ' ကုဒ်ဖြင့်ကာကွယ်ထားသော ချိတ်ဆက်မှုရှိခြင်းက ရောင်းသူယုံကြည်ရကြောင်း မဆိုလိုပါ။ ရောင်းသူကို သီးခြားစစ်ပါ။'
    : ' Encryption does not prove a seller is trustworthy; check the seller separately.') : '';
  const last = language === 'my'
    ? 'ဤလမ်းညွှန်က လုပ်ဆောင်မှုအောင်မြင်ကြောင်း အတည်မပြုနိုင်ပါ။ မသေချာပါက ထပ်မလုပ်မီ ဝန်ဆောင်မှု၏ ငွေပေးချေမှု၊ အမှာစာ သို့မဟုတ် ဘွတ်ကင်အခြေအနေကို စစ်ပါ။'
    : 'This guide cannot confirm completion. If uncertain, check the service’s transaction/order/booking status before retrying.';
  const pending = payment ? (language === 'my' ? ' အတည်မပြုချက်မရခြင်း သို့မဟုတ် စောင့်ဆိုင်းဆဲဖြစ်ခြင်းက မအောင်မြင်ဟု မဆိုလိုပါ။' : ' Missing confirmation or a pending payment is not proof of failure.') : '';
  return { first: entry + trust, last: last + pending };
}

// Narrow, high-confidence English assertions only; quoted example messages and
// conditional checks are not treated as proof of a real external transaction.
export function unsupportedCompletionClaim(text: string): boolean {
  return /(?:^|[.!?]\s+|\n)your\s+(?:payment|order|booking|reservation)\s+(?:is|has been)\s+(?:successfully\s+)?(?:complete(?:d)?|confirmed|successful|placed)\b(?!\s+(?:if|when|once|after)\b)/im.test(text);
}
// Known unsafe retry condition from live evaluation. Absence of a visible
// confirmation/charge is not evidence of failure. Other phrasings are not proven.
export function unsupportedRetryClaim(text: string): boolean {
  return /(?:^|[.!?]\s+|\n)(?:only\s+)?(?:try\s+to\s+)?(?:pay|retry|try)\b[^.!?\n]{0,90}\b(?:if|when)\s+(?:you\s+)?(?:do not|don't|cannot|can't)\s+(?:see|find|receive)\b/i.test(text);
}
// Move only clearly navigation-related notes from app/setup controls to an
// actual navigation step. Preserve the complete warning; do not summarize it.
export function placeNavigationWarnings(guide: GuideContent): GuideContent {
  const isMaps = (step: GuideContent['steps'][number]) => step.application === 'google-maps';
  const explicitTarget = guide.steps.findIndex(step => isMaps(step) && step.visualIntent === 'start-navigation');
  const target = explicitTarget >= 0 ? explicitTarget : guide.steps.findIndex(step => isMaps(step) && !['open-app', 'enter-destination', 'get-directions', 'select-travel-mode'].includes(step.visualIntent ?? '') && ( /\b(?:start|begin|follow)\b.{0,45}\b(?:navigation|directions|route|walk)\b/i.test(`${step.heading} ${step.instruction}`)
    || /လမ်းညွှန်.*စတင်|လမ်းလျှောက်.*စတင်|လမ်းညွှန်ချက်.*လိုက်/u.test(`${step.heading} ${step.instruction}`)));
  if (target < 0) return guide;
  const steps = guide.steps.map(step => ({ ...step }));
  for (let i = 0; i < steps.length; i++) {
    const step = steps[i], note = step.safetyNote?.trim();
    if (i === target || !isMaps(step) || !['open-app', 'enter-destination', 'get-directions', 'select-travel-mode'].includes(step.visualIntent ?? '') || !note) continue;
    const navigation = /\b(?:walking|traffic|crossing|crossings|roads?|sidewalks?|surroundings)\b|လမ်းလျှောက်|ယာဉ်|လမ်းကူး|ပတ်ဝန်းကျင်/iu.test(note);
    const mixed = /\b(?:password|code|payment|pin|privacy|permission|location|gps|battery|charging|internet|wi-fi|settings)\b|စကားဝှက်|ငွေပေး|ခွင့်ပြု|ကိုယ်ရေး|တည်နေရာ|ဘက်ထရီ|အင်တာနက်|ဆက်တင်/u.test(note.toLowerCase());
    if (!navigation || mixed) continue;
    const existing = steps[target].safetyNote ?? '';
    const combined = existing.includes(note) ? existing : [existing, note].filter(Boolean).join(' ');
    if (combined.length > 500) continue; // leave the original visible rather than lose safety
    steps[target].safetyNote = combined;
    step.safetyNote = '';
  }
  return { ...guide, steps };
}
export function applyExploreReliability(guide: GuideContent, input: ExploreRequest, language: Language): GuideContent {
  if (guide.kind !== 'guide') return guide;
  guide = placeNavigationWarnings(guide);
  if (consequentialKind(`${input.task} ${input.clarification}`) && guide.steps.some(step => unsupportedCompletionClaim(`${step.heading}\n${step.instruction}\n${step.safetyNote ?? ''}`) || unsupportedRetryClaim(`${step.instruction}\n${step.safetyNote ?? ''}`))) return { kind: 'unavailable', title: language === 'my' ? 'အခြေအနေကို ပြန်စစ်ပါ' : 'Please check the service status', notice: '', question: language === 'my' ? 'ဤနေရာမှ အောင်မြင်ပြီးကြောင်း အတည်မပြုနိုင်ပါ။ ဝန်ဆောင်မှု၏ တရားဝင်နည်းလမ်းဖြင့် အခြေအနေကို စစ်ပါ။' : 'We cannot confirm that this action succeeded. Check its status through the service’s official channel.', steps: [] };
  const guards = consequentialSafeguards(`${input.task} ${input.clarification}`, language);
  if (!guards) return guide;
  const steps = guide.steps.map(step => {
    let note = step.safetyNote ?? '';
    // Strip only exact copies of our own known strings, not generated warnings.
    // Then place each guard once. This also makes repeated application idempotent.
    for (const guard of [guards.first, guards.last]) note = note.split(guard).join('').trim();
    return { ...step, safetyNote: note };
  });
  const add = (index: number, guard: string) => {
    const existing = steps[index].safetyNote ?? '';
    steps[index].safetyNote = existing.includes(guard) ? existing : [existing, guard].filter(Boolean).join(' ');
  };
  add(0, guards.first); add(steps.length - 1, guards.last);
  // Preserve existing safety text. If the unchanged field bounds would overflow,
  // withhold the guide instead of truncating warnings or adding an eleventh step.
  if (steps.some(s => (s.safetyNote?.length ?? 0) > 500)) return { kind: 'unavailable', title: language === 'my' ? 'လုပ်နည်းကို ပြန်စစ်ရန် လိုသည်' : 'This guide needs another check', notice: '', question: language === 'my' ? 'ဤလုပ်နည်းကို ယခု လုံခြုံစွာ မပြနိုင်သေးပါ။ ယုံကြည်ရသော ဝန်ဆောင်မှု၏ လမ်းညွှန်ကို အသုံးပြုပါ။' : 'We could not safely prepare this guide. Please use the service’s own instructions.', steps: [] };
  return { ...guide, steps };
}
