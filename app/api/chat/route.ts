import OpenAI from "openai";
import { needsWebSearch } from "@/lib/router";
import { buildContext } from "@/lib/buildContext";
import { createServerSupabaseClient } from "@/lib/supabase/server";

const openai = new OpenAI({ apiKey: process.env.OPENAI_API_KEY });
const HISTORY_LIMIT = 100;

async function getOwnedProfile(profileId: string) {
  const supabase = await createServerSupabaseClient();
  const { data: authData, error: authError } = await supabase.auth.getUser();
  if (authError || !authData.user) {
    return { response: Response.json({ error: "Authentication required." }, { status: 401 }) };
  }

  const { data: profile, error: profileError } = await supabase
    .from("profiles")
    .select("*")
    .eq("id", profileId)
    .eq("caregiver_id", authData.user.id)
    .maybeSingle();

  if (profileError) {
    console.error("Could not verify selected end-user profile.", profileError.message);
    return { response: Response.json({ error: "Could not load this Companion." }, { status: 500 }) };
  }
  if (!profile) {
    return { response: Response.json({ error: "Companion not found." }, { status: 404 }) };
  }

  return { supabase, user: authData.user, profile };
}

async function loadProfileContext(
  supabase: Awaited<ReturnType<typeof createServerSupabaseClient>>,
  profileId: string,
) {
  const [healthResult, healthcareContactsResult, emergencyContactsResult, memoriesResult, homeServicesResult] = await Promise.all([
    supabase
      .from("health_info")
      .select("conditions, medications, allergies, medical_notes, doctor_visit_frequency, emergency_contact")
      .eq("user_id", profileId)
      .maybeSingle(),
    supabase
      .from("healthcare_contacts")
      .select("type, name, specialty, organization_name, phone, address, notes")
      .eq("user_id", profileId)
      .order("created_at", { ascending: true }),
    supabase
      .from("emergency_contacts")
      .select("name, relationship, phone, alternative_phone, notes")
      .eq("user_id", profileId)
      .order("created_at", { ascending: true }),
    supabase
      .from("memories")
      .select("type, content, created_at")
      .eq("user_id", profileId)
      .order("created_at", { ascending: false })
      .limit(20),
    // Deliberately omit wifi_password; credentials must never enter AI context.
    supabase
      .from("home_services")
      .select("home_address, home_type, floor, has_elevator, home_notes, internet_provider, internet_service_phone, wifi_network_name, electricity_provider, electricity_service_phone, electricity_notes, gas_provider, gas_service_phone, gas_notes, water_provider, water_service_phone, water_notes, notes")
      .eq("user_id", profileId)
      .maybeSingle(),
  ]);

  const loadError = healthResult.error
    || healthcareContactsResult.error
    || emergencyContactsResult.error
    || memoriesResult.error
    || homeServicesResult.error;
  if (loadError) throw new Error(loadError.message);

  return {
    health: healthResult.data,
    healthcareContacts: healthcareContactsResult.data || [],
    emergencyContacts: emergencyContactsResult.data || [],
    memories: memoriesResult.data || [],
    homeServices: homeServicesResult.data,
  };
}

async function loadConversationHistory(
  supabase: Awaited<ReturnType<typeof createServerSupabaseClient>>,
  profileId: string,
) {
  const { data, error } = await supabase
    .from("messages")
    .select("role, content, created_at")
    .eq("user_id", profileId)
    .order("created_at", { ascending: false })
    .order("role", { ascending: true })
    .limit(HISTORY_LIMIT);

  if (error) throw new Error(error.message);
  return (data || []).reverse();
}

export async function GET(request: Request) {
  const profileId = new URL(request.url).searchParams.get("profileId");
  if (!profileId) return Response.json({ error: "An end-user profile ID is required." }, { status: 400 });

  const owned = await getOwnedProfile(profileId);
  if ("response" in owned) return owned.response;

  try {
    const history = await loadConversationHistory(owned.supabase, profileId);
    return Response.json({
      messages: history.map((item) => ({
        sender: item.role === "user" ? "user" : "assistant",
        text: item.content,
      })),
    });
  } catch (error) {
    console.error("Could not load Companion history.", error);
    return Response.json({ error: "Could not load conversation history." }, { status: 500 });
  }
}

export async function POST(request: Request) {
  let formData: FormData;
  try {
    formData = await request.formData();
  } catch {
    return Response.json({ error: "Invalid chat request." }, { status: 400 });
  }

  const profileId = formData.get("profileId");
  const textValue = formData.get("message");
  const image = formData.get("image");
  if (typeof profileId !== "string" || !profileId) {
    return Response.json({ error: "An end-user profile ID is required." }, { status: 400 });
  }
  if (typeof textValue !== "string" || (!textValue.trim() && !(image instanceof File))) {
    return Response.json({ error: "Enter a message or attach an image." }, { status: 400 });
  }

  const owned = await getOwnedProfile(profileId);
  if ("response" in owned) return owned.response;

  try {
    const [{ health, healthcareContacts, emergencyContacts, memories, homeServices }, history] = await Promise.all([
      loadProfileContext(owned.supabase, profileId),
      loadConversationHistory(owned.supabase, profileId),
    ]);
    let profile = owned.profile;

    // Preserve the existing name-capture behavior, scoped to this owned profile.
    const nameMatch = textValue.match(/my name is\s+(.+)/i);
    const extractedName = nameMatch?.[1]?.trim();
    if (extractedName) {
      const { error: updateError } = await owned.supabase
        .from("profiles")
        .update({ name: extractedName })
        .eq("id", profileId)
        .eq("caregiver_id", owned.user.id);
      if (updateError) throw new Error(updateError.message);
      profile = { ...profile, name: extractedName };
    }

    const instructions = buildContext(
      profile,
      health,
      memories,
      healthcareContacts,
      emergencyContacts,
      homeServices,
    );
    let base64Image: string | null = null;
    const uploadedImage = image instanceof File ? image : null;
    if (uploadedImage) {
      base64Image = Buffer.from(await uploadedImage.arrayBuffer()).toString("base64");
    }

    const useWeb = needsWebSearch(textValue);
    const input = [
      ...history.map((item) => ({
        role: item.role === "user" ? "user" as const : "assistant" as const,
        content: item.content,
      })),
      {
        role: "user" as const,
        content: [
          { type: "input_text" as const, text: textValue },
          ...(base64Image && uploadedImage
            ? [{
                type: "input_image" as const,
                image_url: `data:${uploadedImage.type};base64,${base64Image}`,
              }]
            : []),
        ],
      },
    ];

    const response = await openai.responses.create({
      model: "gpt-4.1",
      tools: useWeb ? [{ type: "web_search_preview" }] : undefined,
      instructions,
      input,
    });
    const reply = response.output_text;

    const { error: saveError } = await owned.supabase.from("messages").insert([
      { user_id: profileId, role: "user", content: textValue },
      { user_id: profileId, role: "assistant", content: reply },
    ]);
    if (saveError) throw new Error(saveError.message);

    return Response.json({ reply });
  } catch (error) {
    console.error("Companion chat request failed.", error);
    return Response.json({ error: "The Companion could not complete that request." }, { status: 500 });
  }
}
