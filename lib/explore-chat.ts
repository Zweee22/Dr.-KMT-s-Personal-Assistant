import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";
import { selectPublishedLesson } from "./explore-published";
import { selectCuratedLesson } from "./explore-curated";

export async function approvedChatLesson(text: string, language: "en" | "my", supabase: SupabaseClient, enabled: boolean) {
  const match = text.trim().match(/^(?:(?:please |can you )?(?:find|recommend|show me|open|start|create|make|generate) (?:me )?(?:an? |the )?(?:interactive )?(?:lesson|course)\b(?: (?:on|about|for))?|(?:is there|do you have) (?:an? )?(?:lesson|course)\b(?: (?:on|about|for))?)\s*(.*)$/i);
  if (!match) return null;
  const task = match[1].trim().replace(/^[\s:]+/, "");
  if (task.length > 1000) return null;
  let query = task;
  const input = { task, device: "unknown" as const, country: "", clarification: "" };
  let picked = enabled && task && (await selectPublishedLesson(input, language, supabase)
    ?? selectCuratedLesson(input, language));
  if (!picked && enabled && /^(google maps|google translate)[?.!]*$/i.test(task)) {
    query = `How do I use ${task}`;
    const retry = { ...input, task: query };
    picked = await selectPublishedLesson(retry, language, supabase) ?? selectCuratedLesson(retry, language);
  }
  if (!picked) return language === "my"
    ? "ဒီအကြောင်းအရာအတွက် သင်ခန်းစာ မတွေ့သေးပါ။"
    : "I couldn’t find a lesson for that topic. You can ask a general question here.";
  return language === "my"
    ? `“${picked.guide.title}” ကို Explore မှာ ရှာနိုင်ပါတယ်။ “${query}” လို့ ရှာပါ။`
    : `You can find “${picked.guide.title}” in Explore. Search for “${query}”.`;
}
