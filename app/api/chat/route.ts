import OpenAI from "openai";
import { supabase } from "@/lib/supabase";
import { needsWebSearch } from "@/lib/router";
import { buildContext } from "@/lib/buildContext";

const openai = new OpenAI({
  apiKey: process.env.OPENAI_API_KEY,
});

export async function POST(request: Request) {
  const formData = await request.formData();
  const messages = JSON.parse(formData.get("messages") as string);
  const image = formData.get("image");

  // -----------------------------
  // PROFILE (caregiver data)
  // -----------------------------
// -----------------------------
// MAIN USER PROFILE
const { data: profile } = await supabase
  .from("profiles")
  .select("*")
  .eq("id", "main-user")
  .maybeSingle();

// MAIN USER HEALTH
const { data: health } = await supabase
  .from("health_info")
  .select("*")
  .eq("user_id", "main-user")
  .maybeSingle();

// WIFE PROFILE
const { data: wifeProfile } = await supabase
  .from("profiles")
  .select("*")
  .eq("id", "wife")
  .maybeSingle();

// WIFE HEALTH
const { data: wifeHealth } = await supabase
  .from("health_info")
  .select("*")
  .eq("user_id", "wife")
  .maybeSingle();

  // -----------------------------
  // MEMORIES (structured data)
  // -----------------------------
  const { data: memories } = await supabase
    .from("memories")
    .select("*")
    .eq("user_id", "main-user")
    .order("created_at", { ascending: false })
    .limit(20);

    const memoryContext = (memories || [])
  .map((m: any) => `- ${m.type}: ${m.content}`)
  .join("\n");

const context = buildContext(
  profile,
  health,
  wifeProfile,
  wifeHealth,
  memoryContext
);

  // -----------------------------
  // IMAGE HANDLING (optional)
  // -----------------------------
  let base64Image: string | null = null;

  if (image instanceof File) {
    const buffer = Buffer.from(await image.arrayBuffer());
    base64Image = buffer.toString("base64");
  }

  // -----------------------------
  // DETECT "my name is"
  // -----------------------------
  const lastUserMessage = messages[messages.length - 1];
  const text = lastUserMessage?.text?.toLowerCase();
  
const useWeb = needsWebSearch(lastUserMessage.text || "");

  if (text?.includes("my name is")) {
    const extractedName = lastUserMessage.text.split("my name is")[1]?.trim();

    if (extractedName) {
      await supabase.from("profiles").upsert({
        id: "main-user",
        name: extractedName,
      });
    }
  }

  // -----------------------------
  // OPENAI CALL
  // -----------------------------
const response = await openai.responses.create({
  model: "gpt-4.1",
tools: useWeb
  ? [
      {
        type: "web_search_preview",
      },
    ]
  : undefined,
  instructions: context,
  input: [

// Previous conversation
...messages.slice(0, -1).map((msg: any) => ({
  role: msg.sender === "user" ? "user" : "assistant",
  content: msg.text,
})),

// Latest user message
{
  role: "user",
  content: [
    {
      type: "input_text",
      text: lastUserMessage.text || "",
    },

    ...(base64Image
      ? [
          {
            type: "input_image",
            image_url: `data:${(image as File).type};base64,${base64Image}`,
          },
        ]
      : []),
  ],
},
  ],
});

const reply = response.output_text;

  // -----------------------------
  // SAVE CHAT HISTORY
  // -----------------------------
  await supabase.from("messages").insert([
    {
      role: "user",
      content: lastUserMessage.text,
    },
    {
      role: "assistant",
      content: reply,
    },
  ]);

 return Response.json({
  reply,
});
}