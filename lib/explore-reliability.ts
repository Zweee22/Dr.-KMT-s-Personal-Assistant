import type { ExploreRequest, GuideContent } from './explore';

type Language = 'en' | 'my';
// Conservative lexical routing, not a general intent/safety classifier. It covers
// common English/Burmese commerce requests and deliberately excludes 'order files'
// and 'read a book'. Other wordings remain a documented coverage limitation.
export function rideBookingTask(text: string): boolean {
 return /\b(?:book|booking|reserve|request|order|hail)\b(?:[\s-]+[\p{L}\p{N}'’]+){0,5}[\s-]+(?:taxi|cab|ride|rides)\b|တက္ကစီ.*(?:မှာ|ငှား)|ကားငှား/u.test(text.toLowerCase());
}

// Presence gate only, not geocoding or proof of market availability.
export function serviceLocationQuestion(input: ExploreRequest, language: Language): string | null {
 const detail = `${input.country} ${input.clarification}`.replace(/\b(?:iphone|ipad|ios|android|phone|yes|no|unknown|not sure|i don't know)\b/gi, '').replace(/[\s,.!?]+/g, '').trim();
 const locatedTask = /\bin\s+(?!(?:the|an?|my|your|this|here|there|home|airport|hotel|office|station|nearby|anywhere|grab|uber|maps|google|app|phone|website)\b)[\p{L}][\p{L} -]{1,70}/iu.test(input.task);
 if (!rideBookingTask(input.task) || detail || locatedTask) return null;
 return language === 'my' ? 'မည်သည့်နိုင်ငံနှင့် မြို့တွင် ကားငှားမည်နည်း။' : 'Which country and city will you book the ride in?';
}

export function consequentialKind(text: string): 'payment' | 'transaction' | null {
  if (/\b(?:pay|payment|checkout|purchase|transaction|transfer money|buy online|buy something online)\b|ငွေပေး|ငွေချေ|ငွေလွှဲ/u.test(text.toLowerCase())) return 'payment';
  if (rideBookingTask(text) || /\bbooking\b|\bbook\s+(?:(?:an?|the|my)\s+)?(?:online\s+)?(?:appointment|flight|ticket|hotel|room|table|taxi|ride)|\border(?:ing)?\s+(?:(?:an?|the|my|some)\s+)?(?:food|meal|groceries|items|products)|ဘွတ်ကင်|ကြိုတင်မှာ|အစားအစာမှာ/u.test(text.toLowerCase())) return 'transaction';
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
    ? 'ဤလမ်းညွှန်က အောင်မြင်ကြောင်း မအတည်ပြုနိုင်ပါ။ ထပ်မလုပ်မီ တရားဝင်အခြေအနေကို စစ်ပါ။ မသေချာပါက ထပ်မလုပ်ဘဲ တရားဝင်အကူအညီ သို့မဟုတ် စောင့်ရှောက်သူကို မေးပါ။'
    : 'This guide cannot confirm completion. Check official status before retrying. If unclear, do not submit again; ask official support or a trusted caregiver.';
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
// Conservative proposal check, applied per generated field before server notes.
// A later warning or pending-charge condition cannot excuse an earlier retry.
// Known English proposals need an explicit provider-confirmed failed/not-submitted
// outcome in the same sentence. This is not general semantic verification.
export function unsafeConsequentialRetry(text: string): boolean {
 const sentences = text.toLowerCase().split(/[.!?;\n]+/);
 return sentences.some(sentence => {
  const proposals = [...sentence.matchAll(/\b(?:retry|re-submit|resubmit|rebook|try again|pay again|book again|order again|submit again|send again|request again|repeat (?:the |your )?(?:payment|booking|order|transaction))\b/g)];
  return proposals.some(match => {
   const prefix = sentence.slice(0, match.index);
   if (/(?:do not|don't|never|avoid|must not|not to)\s+(?:(?:automatically|simply|just|immediately|ever)\s+){0,2}$/.test(prefix)) return false;
   // The proposal must be conditional on an established unsuccessful outcome,
   // not merely no confirmation, no charge, a delay or checking status alone.
   const established = /\b(?:service|provider|bank|official (?:status|history|record)|booking status|transaction status|order status)\b[^;.!?]{0,65}\bconfirm(?:s|ed)?\b[^;.!?]{0,55}\b(?:failed|not submitted|not placed|not created)\b/.test(sentence);
   const conditional = /\b(?:only[^.!?;]{0,35}\b(?:if|after|once|when)|after|once)\b/.test(sentence);
   const uncertain = /\b(?:unclear|unknown|pending|uncertain|no confirmation|do not see|don't see|not sure)\b/.test(sentence);
   const unconfirmed = /\b(?:not|never|cannot|can't|doesn't)\b[^;.!?]{0,25}\bconfirm|\bconfirm(?:s|ed)?\b[^;.!?]{0,55}\b(?:whether|not failed)\b/.test(sentence);
   return !established || !conditional || uncertain || unconfirmed;
  });
 });
}

// Three narrow, topic-independent contradiction forms. Questions and their own
// answers are compared, never unrelated checkpoints or visual availability.
export function contradictoryCheckpoint(step: GuideContent['steps'][number]): boolean {
 if (!step.checkpoint) return false;
 const question = step.heading.toLowerCase();
 const yes = step.instruction.toLowerCase().replace(/^(?:great|good|okay|ok)[!,.:\s]+/, '');
 const no = step.checkpoint.noInstruction.toLowerCase();
 if (/^is (?:the |your )?(?:[\p{L}]+ ){0,4}app (?:already )?open\b/u.test(question)
   && /^open (?:the |your |it\b)(?:[\p{L}]+ ){0,4}(?:app(?=[.!?,]|$| (?:on|to|and)\b)|$)/u.test(yes)) return true;
 const entered = /^have you (?:already )?(?:entered|typed) (?:the |your )?(.+?)[?.]*$/.exec(question);
 if (entered) {
  const object = entered[1].replace(/[?.]+$/, '').trim();
  if (object && (yes.startsWith(`type ${object}`) || yes.startsWith(`type your ${object}`) || yes.startsWith(`enter ${object}`) || yes.startsWith(`enter your ${object}`) || yes.startsWith(`type the ${object}`) || yes.startsWith(`enter the ${object}`))) return true;
 }
 const visible = /^(?:can you|do you) see (?:the |a |an |your )?([^?]{1,70}?(?:field|box|button|control))\?*$/.exec(question);
 if (visible && /^(?:tap|click|press|select)\b/.test(no)) {
  const control = visible[1].replace(/^(?:the |a |an |your )/, '').trim();
  if (no.startsWith(`tap the ${control}`) || no.startsWith(`click the ${control}`) || no.startsWith(`press the ${control}`) || no.startsWith(`select the ${control}`)) return true;
 }
 return false;
}
// These targeted lexical checks withhold uncertain new output; they do not
// establish general procedural correctness or rewrite old signed snapshots.
export function unsafeCancellationRetry(text: string): boolean {
 const match = /\bcancel(?:ling|ing)?\b[^.!?\n]{0,140}\b(?:retry|try again|rebook|book again|request again)\b/i.exec(text);
 if (!match) return /ပယ်ဖျက်.{0,70}(?:ထပ်မှာ|ပြန်မှာ|ထပ်ကြိုးစား)/u.test(text) && !/မပယ်ဖျက်|မလုပ်ပါနှင့်/u.test(text);
 const prefix = text.slice(Math.max(0, match.index - 25), match.index);
 if (/(?:do not|don't|never|avoid)\s+(?:automatically\s+)?$/i.test(prefix)) return false;
 return !(/\b(?:check|verify)\b[^.!?\n]{0,60}\b(?:booking|ride|request)?\s*status\b/i.test(text)
   && /cancellation\s+(?:rules|policy)|cancel[^.!?\n]{0,30}rules/i.test(text) && /\bfees?\b/i.test(text)
   && /confirm(?:ed)?[^.!?\n]{0,35}cancel|cancel[^.!?\n]{0,35}confirm(?:ed)?/i.test(text));
}
export function wifiInternetClaim(text: string): boolean {
 const proof = /(?:wi[ -]?fi\s+(?:icon|symbol|indicator|connection)|network connection)[^.!?\n]{0,60}\b(?:proves|guarantees|means)\b[^.!?\n]{0,30}\b(?:internet|online)\b/i.exec(text);
 return /\b(?:you(?:'re| are)\s+(?:now\s+)?online|internet\s+(?:is working|works))\b[^.!?\n]{0,35}\b(?:if|when)\b[^.!?\n]{0,60}\b(?:icon|symbol|indicator|see it)\b/i.test(text)
   || !!proof && !/\b(?:not|never|cannot|can't|doesn't)\b/i.test(proof[0])
   || /ဝိုင်ဖိုင်.*(?:ပုံ|သင်္ကေတ).*တွေ့.*အင်တာနက်.*(?:ရပြီ|ရှိပြီ)/u.test(text) && !/မအတည်ပြု|မဆိုလို|မဟုတ်/u.test(text);
}
export function paymentActionRequested(task: string): boolean {
 if (/\b(?:scam|suspicious|recogniz\w*|understand\w*|what is|should i)\b|လိမ်လည်|သတိပြု|နားလည်|ဘာလဲ|ခွဲခြား/iu.test(task)) return false;
 return /\b(?:pay|checkout|purchase|transfer money)\b|\b(?:make|send|submit|complete|authorize)\b.{0,50}\b(?:payment|money)\b|ငွေပေးချေ|ငွေလွှဲ/iu.test(task);
}
export function hasPaymentPhases(guide: GuideContent): boolean {
 const review = guide.steps.findIndex(s => /\b(?:check|review|verify|double-check)\b.{0,100}\b(?:recipient|seller|amount|total|details|fees)\b|(?:လက်ခံသူ|စုစုပေါင်း|ပမာဏ).*စစ်/u.test(s.instruction.toLowerCase()));
 const authorize = guide.steps.findIndex(s => {
  const text = s.instruction.toLowerCase();
  const matches = [...text.matchAll(/\b(?:tap|press|click|select)\b[^.!?\n]{0,55}\b(?:pay|confirm|submit|authorize|send)\b|\b(?:authorize|submit|confirm)\s+(?:(?:the|your|this)\s+)?payment\b/g)];
  return matches.some(m => !/(?:do not|don't|never|avoid|before|without)\b[^.!?\n]*$/i.test(text.slice(Math.max(0, m.index - 70), m.index)))
    || /(?:ငွေပေးချေ|ပေးချေရန်|အတည်ပြု).*ခလုတ်.*နှိပ်/u.test(text) && !/မနှိပ်/u.test(text);
 });
 const status = guide.steps.findIndex((s, i) => i > authorize && /\b(?:check(?:ed|ing)?|verify|verified|confirm(?:ed)?|look|see|seen)\b.{0,100}\b(?:transaction|payment|order)?\s*status\b|(?:ငွေပေးချေမှု|ပေးချေမှု).*အခြေအနေ.*(?:စစ်|ကြည့်)/u.test(`${s.heading} ${s.instruction}`.toLowerCase()));
 return review >= 0 && authorize >= review && status > authorize;
}
function withheld(language: Language): GuideContent {
 return { kind: 'unavailable', title: language === 'my' ? 'လုပ်နည်းကို ပြန်စစ်ရန် လိုသည်' : 'This guide needs another check', notice: '', question: language === 'my' ? 'ဤလုပ်နည်းကို ယခု လုံခြုံစွာ မပြနိုင်သေးပါ။ ဝန်ဆောင်မှု၏ တရားဝင်လမ်းညွှန်ကို အသုံးပြုပါ။' : 'We could not safely prepare this guide. Please use the service’s own instructions.', steps: [] };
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
  const task = `${input.task} ${input.clarification}`;
  const adaptive = guide.steps.every(s => s.checkpoint?.version === 1);
  const texts = guide.steps.map(s => `${s.heading}\n${s.instruction}\n${s.checkpoint?.noInstruction ?? ''}\n${s.safetyNote ?? ''}`);
  if (consequentialKind(task) && guide.steps.some(s =>
    [s.instruction, s.checkpoint?.noInstruction ?? '', s.safetyNote ?? ''].some(text => unsafeCancellationRetry(text) || unsafeConsequentialRetry(text)))) return withheld(language);
  if (adaptive) {
    if (guide.steps.some(contradictoryCheckpoint)) return withheld(language);
    // Reject only empty teaching acknowledgments, not legitimate outcome checks.
    if (guide.steps.some(s => /^(?:great|good|well done|okay|ok|yes|no|continue|next)[.!\s]*$/i.test(s.instruction.trim()) || /^(?:try again|ask for help)[.!\s]*$/i.test(s.checkpoint!.noInstruction.trim()))) return withheld(language);
    const questions = guide.steps.map(s => s.heading.toLowerCase().replace(/[?။၊\s]+/gu, ' ').trim());
    if (new Set(questions).size !== questions.length) return withheld(language);
    if (paymentActionRequested(task) && consequentialKind(task) === 'payment' && !hasPaymentPhases(guide)) return withheld(language);
  }
  if (/wi[ -]?fi|ဝိုင်ဖိုင်/i.test(task)) {
    if (texts.some(wifiInternetClaim)) return withheld(language);
    const note = language === 'my' ? 'ဝိုင်ဖိုင်ကွန်ရက် ချိတ်ထားခြင်းက အင်တာနက်ရကြောင်း မအတည်ပြုနိုင်ပါ။ အင်တာနက်လိုလျှင် ယုံကြည်ရသော ဝက်ဘ်စာမျက်နှာတစ်ခု ဖွင့်ကြည့်ပါ။' : 'A Wi-Fi connection indicator does not prove internet access. If you need internet, try opening a webpage you already trust.';
    const steps = guide.steps.map(s => ({ ...s })); const last = steps[steps.length - 1];
    if (!(last.safetyNote ?? '').includes(note)) last.safetyNote = [last.safetyNote, note].filter(Boolean).join(' ');
    if ((last.safetyNote?.length ?? 0) > 500) return withheld(language);
    guide = { ...guide, steps };
  }
  if (consequentialKind(`${input.task} ${input.clarification}`) && guide.steps.some(step => unsupportedCompletionClaim(`${step.heading}\n${step.instruction}\n${step.checkpoint?.noInstruction ?? ''}\n${step.safetyNote ?? ''}`) || unsupportedRetryClaim(`${step.instruction}\n${step.checkpoint?.noInstruction ?? ''}\n${step.safetyNote ?? ''}`))) return { kind: 'unavailable', title: language === 'my' ? 'အခြေအနေကို ပြန်စစ်ပါ' : 'Please check the service status', notice: '', question: language === 'my' ? 'ဤနေရာမှ အောင်မြင်ပြီးကြောင်း အတည်မပြုနိုင်ပါ။ ဝန်ဆောင်မှု၏ တရားဝင်နည်းလမ်းဖြင့် အခြေအနေကို စစ်ပါ။' : 'We cannot confirm that this action succeeded. Check its status through the service’s official channel.', steps: [] };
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
