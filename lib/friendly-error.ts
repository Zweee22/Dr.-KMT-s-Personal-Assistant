/**
 * One way to explain failures (never raw database text): what went wrong, whose side it is on,
 * and how to fix it. English + Burmese for parent screens; caregiver screens use English.
 */
export type ErrorCause = "connection" | "ours" | "session" | "limit" | "input" | "permission";
export type FriendlyError = { cause: ErrorCause; title: string; whose: string; fix: string };
type Lang = "en" | "my";

const COPY: Record<Lang, Record<ErrorCause, Omit<FriendlyError, "cause">>> = {
  en: {
    connection: { title: "No connection right now", whose: "This is a connection problem, not something you did.", fix: "Check Wi-Fi or mobile data, then try again." },
    ours: { title: "Something went wrong on our side", whose: "This is our fault, not yours.", fix: "Please try again in a moment. Your work is still here." },
    session: { title: "You were signed out", whose: "For your safety, sign-ins end after a while.", fix: "Sign in again. Anything you typed is saved on this device." },
    limit: { title: "Daily limit reached", whose: "Everyone has a daily limit to keep the service fair.", fix: "Please try again tomorrow." },
    input: { title: "Please check what you entered", whose: "One field needs a small change.", fix: "Follow the hint next to the highlighted field." },
    permission: { title: "Access isn't allowed", whose: "Your account can't open this part.", fix: "Go back, or ask the administrator if you think this is wrong." },
  },
  my: {
    connection: { title: "ယခု အင်တာနက် မချိတ်ဆက်ထားပါ", whose: "ဤသည်မှာ အင်တာနက် ပြဿနာဖြစ်ပြီး သင့်အမှား မဟုတ်ပါ။", fix: "Wi-Fi သို့မဟုတ် မိုဘိုင်းဒေတာကို စစ်ပြီး ပြန်ကြိုးစားပါ။" },
    ours: { title: "ကျွန်ုပ်တို့ဘက်တွင် ပြဿနာ ဖြစ်နေပါသည်", whose: "ဤသည်မှာ ကျွန်ုပ်တို့၏ အမှားဖြစ်ပြီး သင့်အမှား မဟုတ်ပါ။", fix: "ခဏနေမှ ပြန်ကြိုးစားပါ။ သင့်စာများ မပျောက်ပါ။" },
    session: { title: "အကောင့်မှ ထွက်သွားပါပြီ", whose: "လုံခြုံရေးအတွက် အချိန်တစ်ခုကြာလျှင် ထွက်သွားပါသည်။", fix: "ပြန်ဝင်ပါ။ ရိုက်ထားသော စာများကို ဤစက်တွင် သိမ်းထားပါသည်။" },
    limit: { title: "ယနေ့အတွက် အကန့်အသတ် ပြည့်သွားပါပြီ", whose: "ဝန်ဆောင်မှု မျှတစေရန် နေ့စဉ် အကန့်အသတ် ရှိပါသည်။", fix: "မနက်ဖြန် ပြန်ကြိုးစားပါ။" },
    input: { title: "ဖြည့်ထားသည်ကို ပြန်စစ်ပါ", whose: "အကွက်တစ်ခုကို အနည်းငယ် ပြင်ရန် လိုပါသည်။", fix: "အမှတ်အသားပြထားသော အကွက်ဘေးရှိ အကြံပြုချက်ကို လိုက်နာပါ။" },
    permission: { title: "ဝင်ခွင့် မရှိပါ", whose: "သင့်အကောင့်ဖြင့် ဤအပိုင်းကို ဖွင့်၍ မရပါ။", fix: "နောက်သို့ ပြန်သွားပါ၊ သို့မဟုတ် စီမံသူကို မေးပါ။" },
  },
};

/** Pick the cause from an HTTP status, a fetch failure, or the browser's online flag. */
export function errorCause(input: { status?: number; offline?: boolean; networkError?: boolean; code?: string }): ErrorCause {
  if (input.offline || input.networkError) return "connection";
  if (input.code === "daily_ai_limit" || input.status === 429) return "limit";
  if (input.status === 401) return "session";
  if (input.status === 403) return "permission";
  if (input.status === 400 || input.status === 413 || input.status === 422) return "input";
  return "ours";
}
export function friendlyError(cause: ErrorCause, language: string | null | undefined = "en"): FriendlyError {
  const lang: Lang = language === "my" ? "my" : "en";
  return { cause, ...COPY[lang][cause] };
}
