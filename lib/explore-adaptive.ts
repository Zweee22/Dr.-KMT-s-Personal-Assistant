import type { LessonMedia, ExploreResult, PopupVisuals } from "./explore";
import type { VisualAction, VisualIntent } from './explore-visuals';
export type AdaptiveCheckpoint = { popupVisuals?: PopupVisuals; media?: LessonMedia; id: string; question: string; yes: string; no: string; action: VisualAction; intent: VisualIntent; safetyNote?: string; visualId?: string | null };
const en = [
 ['recognize','Do you see Google Maps on your phone?','Tap Google Maps to open it.','Look for the multicolored map-pin icon. If it is missing, find Google Maps in your official App Store or Google Play. Return here when it is available.','tap','open-app'],
 ['open','Is Google Maps open?','You are ready to find the search field.','Tap Google Maps. If a permission question appears, read it first. Location access helps when starting from your current location; you can also enter a starting place manually.','none','none'],
 ['search','Do you see a search field?','Tap the search field.','Look for a field for searching places. Its position and wording can vary. Close any panel covering the map if needed.','tap','enter-destination'],
 ['enter','Have you entered the destination you want?','Run the search using the search control on your keyboard or screen.','Tap the search field and type the place name. Add its town or area if several places have the same name.','none','none'],
 ['result','Do you see the correct destination in the results?','Check its name and address, then select it.','Check your spelling and the town or area. Search again if the results are not the place you want.','none','none'],
 ['directions','Do you see Directions for your selected place?','Tap Directions to see route choices.','Select the destination first, then look for Directions in its place details. The example shows separate screens before and after tapping Directions.','tap','get-directions'],
 ['mode','Can you find the travel-mode choices?','Choose how you will travel, such as walking or driving.','After opening Directions, look for travel choices, often shown with a person, car or public-transport symbol. Available choices vary by place.','none','none'],
 ['review','Does the route match your destination and travel mode?','Check the starting place and proposed route. If the starting place is wrong, change it before travelling.','Check the destination, starting place and travel mode again. Choose a suitable route; do not begin travelling until these details are right.','tap','review-route'],
 ['complete','Have you checked a suitable route and are you ready to finish this lesson?','You have confirmed that you found and checked a route. This lesson does not start navigation for you. If you travel, follow local signs and check your surroundings; stop somewhere safe before looking at your phone.','Stay here or go Back to review the route. You can finish when you have checked it.','none','none'],
] as const;
const my = [
 ['ဖုန်းတွင် Google Maps ကို တွေ့ပါသလား။','Google Maps ကို နှိပ်၍ ဖွင့်ပါ။','ရောင်စုံ မြေပုံပင်အိုင်ကွန်ကို ရှာပါ။ မရှိလျှင် တရားဝင် App Store သို့မဟုတ် Google Play တွင် Google Maps ကို ရှာပါ။ ရရှိပြီးမှ ပြန်လာပါ။'],
 ['Google Maps ပွင့်နေပါသလား။','ရှာဖွေရေးအကွက်ကို ရှာရန် အသင့်ဖြစ်ပါပြီ။','Google Maps ကို နှိပ်ပါ။ ခွင့်ပြုချက်တောင်းလျှင် အရင်ဖတ်ပါ။ လက်ရှိနေရာမှ သွားရန် တည်နေရာခွင့်ပြုချက်က အထောက်အကူဖြစ်သည်။ စတင်မည့်နေရာကိုလည်း ကိုယ်တိုင်ထည့်နိုင်သည်။'],
 ['ရှာဖွေရေးအကွက်ကို တွေ့ပါသလား။','ရှာဖွေရေးအကွက်ကို နှိပ်ပါ။','နေရာရှာရန် အကွက်ကို ရှာပါ။ နေရာနှင့် စာသား ကွဲနိုင်သည်။ မြေပုံကို ဖုံးနေသော အကွက်ရှိလျှင် ပိတ်ပါ။'],
 ['သွားလိုသည့်နေရာကို ထည့်ပြီးပါပြီလား။','ကီးဘုတ် သို့မဟုတ် မျက်နှာပြင်ရှိ ရှာဖွေရန် ခလုတ်ဖြင့် ရှာပါ။','ရှာဖွေရေးအကွက်ကို နှိပ်ပြီး နေရာအမည်ကို ရိုက်ပါ။ အမည်တူများရှိလျှင် မြို့ သို့မဟုတ် ရပ်ကွက်ကို ထည့်ပါ။'],
 ['ရလဒ်များတွင် မှန်ကန်သောနေရာကို တွေ့ပါသလား။','အမည်နှင့် လိပ်စာကို စစ်ပြီး ရွေးပါ။','စာလုံးပေါင်းနှင့် မြို့ကို စစ်ပါ။ မမှန်လျှင် ပြန်ရှာပါ။'],
 ['ရွေးထားသောနေရာအတွက် Directions ကို တွေ့ပါသလား။','လမ်းကြောင်းများကြည့်ရန် Directions ကို နှိပ်ပါ။','နေရာကို အရင်ရွေးပြီး ၎င်း၏အသေးစိတ်တွင် Directions ကို ရှာပါ။ ပုံတွင် Directions မနှိပ်မီနှင့် နှိပ်ပြီးနောက် မျက်နှာပြင်နှစ်ခုကို ပြထားသည်။'],
 ['သွားလာမည့်နည်းလမ်းများကို တွေ့ပါသလား။','လမ်းလျှောက် သို့မဟုတ် ကားစီးကဲ့သို့ သွားမည့်နည်းကို ရွေးပါ။','Directions ဖွင့်ပြီးနောက် လူ၊ ကား သို့မဟုတ် အများပြည်သူသယ်ယူပို့ဆောင်ရေး ပုံများကို ရှာပါ။ နေရာအလိုက် ရွေးချယ်စရာ ကွဲနိုင်သည်။'],
 ['လမ်းကြောင်းသည် သွားမည့်နေရာနှင့် သွားလာမည့်နည်း ကိုက်ညီပါသလား။','စတင်မည့်နေရာနှင့် လမ်းကြောင်းကို စစ်ပါ။ စတင်မည့်နေရာမှားလျှင် မသွားမီ ပြင်ပါ။','သွားမည့်နေရာ၊ စတင်မည့်နေရာနှင့် သွားလာမည့်နည်းကို ပြန်စစ်ပါ။ မှန်ကန်သည်အထိ မသွားသေးပါနှင့်။'],
 ['သင့်လျော်သောလမ်းကြောင်းကို စစ်ပြီး သင်ခန်းစာပြီးရန် အသင့်ဖြစ်ပါသလား။','လမ်းကြောင်းကို ရှာပြီး စစ်ခဲ့ကြောင်း သင်အတည်ပြုထားပါသည်။ ဤသင်ခန်းစာက လမ်းညွှန်မှုကို အလိုအလျောက် မစတင်ပါ။ သွားလာလျှင် ဆိုင်းဘုတ်နှင့် ပတ်ဝန်းကျင်ကို သတိထားပါ။ ဖုန်းကြည့်ရန် လုံခြုံသောနေရာတွင် ရပ်ပါ။','ဤနေရာတွင် နေပါ သို့မဟုတ် နောက်သို့ပြန်၍ စစ်ပါ။ စစ်ပြီးမှ ပြီးဆုံးနိုင်ပါသည်။'],
];
export function adaptiveCheckpoints(language: string): AdaptiveCheckpoint[] {
 return en.map((row, i) => ({ id: row[0], question: language === 'my' ? my[i][0] : row[1], yes: language === 'my' ? my[i][1] : row[2], no: language === 'my' ? my[i][2] : row[3], action: row[4], intent: row[5] }));
}
export type HelpMessage = { role: 'user' | 'assistant'; content: string };
export function parseAdaptiveHelp(value: unknown) {
 if (!value || typeof value !== 'object') return null;
 const v = value as Record<string, unknown>;
 if (typeof v.checkpoint !== 'string' || !(adaptiveCheckpoints('en').some(c => c.id === v.checkpoint) || (v.envelope && /^step-[0-9]$/.test(v.checkpoint))) || (v.answer !== 'yes' && v.answer !== 'no') || !Array.isArray(v.messages) || v.messages.length > 16) return null;
 if (!v.messages.every((m, i) => m && m.role === (i % 2 === 0 ? 'user' : 'assistant') && typeof m.content === 'string' && m.content.trim().length > 0 && m.content.length <= 2000)) return null;
 if (!v.messages.length || v.messages.length % 2 !== 1) return null;
 return { checkpoint: v.checkpoint, answer: v.answer as 'yes' | 'no', messages: v.messages as HelpMessage[], envelope: v.envelope };
}
export const ADAPTIVE_KEY = 'care-companion:adaptive-explore:v1';
export type AdaptiveState = { scope: string; lessonId?: string; index: number; answer: 'yes' | 'no' | null; popup: boolean; help: boolean; complete: boolean; messages: HelpMessage[]; updatedAt: number };
export function parseAdaptiveState(raw: string, scope: string, now = Date.now()): AdaptiveState | null {
 try {
 if (raw.length > 40000) return null;
 const v = JSON.parse(raw) as AdaptiveState;
 if (!/^[a-f0-9]{64}$/.test(scope) || v.scope !== scope || !Number.isInteger(v.index) || v.index < 0 || v.index >= (v.lessonId ? 10 : en.length) || !['yes','no',null].includes(v.answer) || [v.popup,v.help,v.complete].some(x => typeof x !== 'boolean') || !Number.isFinite(v.updatedAt) || now < v.updatedAt || now-v.updatedAt > 8*3600000 || !Array.isArray(v.messages) || v.messages.length > 16) return null;
 if (v.lessonId !== undefined && (typeof v.lessonId !== 'string' || !/^[a-f0-9-]{36}$/i.test(v.lessonId))) return null;
 if ((v.popup || v.help) && !v.answer || v.complete && ((!v.lessonId && v.index !== en.length-1) || v.answer !== 'yes')) return null;
 if (!v.messages.every((m,i) => m && m.role === (i%2 ? 'assistant':'user') && typeof m.content === 'string' && m.content.length > 0 && m.content.length <= 2000)) return null;
 return v;
 } catch { return null; }
}
export function adaptiveAdvance(state: AdaptiveState, count: number = en.length): AdaptiveState {
 if (state.answer !== 'yes') return { ...state, popup: false, help: false };
 if (state.index === count-1) return { ...state, popup: false, help: false, complete: true };
 return { ...state, index: state.index+1, answer: null, popup: false, help: false, messages: [] };
}

export function readAdaptiveState(scope: string): AdaptiveState | null {
 try { const raw = sessionStorage.getItem(ADAPTIVE_KEY); if (!raw) return null; const state = parseAdaptiveState(raw, scope); if (!state) sessionStorage.removeItem(ADAPTIVE_KEY); return state; } catch { return null; }
}

// Stage 1 routing only: explicit Google Maps basics/directions, not every Maps task.
// Unrecognized wording keeps the existing free-form generator; no model/classifier call.
export function isAdaptiveMapsTask(task: string): boolean {
 const text = task.trim().toLowerCase();
 if (!/\bgoogle\s*maps\b/.test(text)) return false;
 if (/\b(?:delete|history|offline|street\s*view|share|traffic|settings|permission|install|download|avoid\s+tolls|save\s+(?:a\s+)?place)\b|\b(?:leave|write|post|read)\s+(?:a\s+)?review\b|\breview\s+(?:a\s+)?(?:business|restaurant|place)\b/.test(text)) return false;
 return /\b(?:directions?|routes?|navigate|navigation)\b|လမ်းကြောင်း|လမ်းညွှန်/.test(text)
   || /^(?:how\s+(?:do|can)\s+i\s+)?(?:use|start\s+using)\s+google\s*maps[?.!\s]*$/.test(text)
   || /\b(?:get|walk|drive|travel|find\s+my\s+way)\s+to\b/.test(text);
}

export function guideCheckpoints(guide: ExploreResult, includePopupVisuals = false): AdaptiveCheckpoint[] | null {
 if (guide.kind !== 'guide' || !guide.steps.length || !guide.steps.every(s => s.checkpoint?.version === 1)) return null;
 return guide.steps.map((step, index) => ({ id: `step-${index}`, question: step.heading, yes: step.instruction, no: step.checkpoint!.noInstruction,
   ...(includePopupVisuals && step.popupVisuals ? { popupVisuals: step.popupVisuals } : {}), action: step.action ?? 'none', intent: step.visualIntent ?? 'none', media: step.media, safetyNote: step.safetyNote, visualId: step.visualId }));
}
