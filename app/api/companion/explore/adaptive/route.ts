import OpenAI from 'openai';
import { resolveCompanionAccess } from '@/lib/companion-authorization';
import { isSameOriginCompanionRequest } from '@/lib/companion-request-origin';
import { createPrivilegedSupabaseClient } from '@/lib/supabase/admin';
import { exploreSessionScope } from '@/lib/explore-session-server';
import { adaptiveCheckpoints, parseAdaptiveHelp, guideCheckpoints } from '@/lib/explore-adaptive';
import { matchGeneratedExploreVisual } from '@/lib/explore-visual-matching';
import { verifySavedGuide, parseSavedSnapshot } from '@/lib/explore-saved-server';
import { consequentialSafeguards } from '@/lib/explore-reliability';
import { getLearnerCopy } from '@/lib/learner-copy';
import { getAppSettings } from '@/lib/app-settings';
import { composeHelpInstructions } from '@/lib/ai-behavior';
export const runtime = 'nodejs';
const json = (body: object, status = 200) => Response.json(body, { status, headers: { 'Cache-Control': 'no-store' } });
export async function GET() {
 const access = await resolveCompanionAccess();
 if (!access.ok || access.mode !== 'end-user') return json({ code: 'access' }, 403);
 const language = getLearnerCopy(access.profile.language).lang === 'my' ? 'my' : 'en';
 return json({ scope: exploreSessionScope(access.profile.id, access.user.id), language, checkpoints: adaptiveCheckpoints(language).map(c => ({ ...c, visualId: matchGeneratedExploreVisual(c.action, { application: 'google-maps', device: 'unknown', visualIntent: c.intent }) })) });
}
export async function POST(request: Request) {
 if (!isSameOriginCompanionRequest(request)) return json({ code: 'access' }, 403);
 try {
 const settings = await getAppSettings();
 if (!settings.features.explore) return json({ code: 'feature_disabled' }, 503);
 const access = await resolveCompanionAccess();
 if (!access.ok || access.mode !== 'end-user') return json({ code: 'access' }, 403);
 if (!request.headers.get('content-type')?.includes('application/json') || !request.body) return json({ code: 'input' }, 400);
 const reader = request.body.getReader(); const chunks: Uint8Array[] = []; let size = 0;
 try { while (true) { const { done, value } = await reader.read(); if (done) break; size += value.byteLength; if (size > 302144) { await reader.cancel(); return json({ code: 'input' }, 413); } chunks.push(value); } } finally { reader.releaseLock(); }
 const input = parseAdaptiveHelp(JSON.parse(Buffer.concat(chunks).toString('utf8')));
 if (!input) return json({ code: 'input' }, 400);
 let language: 'en' | 'my' = getLearnerCopy(access.profile.language).lang === 'my' ? 'my' : 'en';
 let task = 'Find directions to a destination using Google Maps';
 let device = 'unknown';
 let checkpoint;
 if (input.envelope !== undefined) {
   const signed = verifySavedGuide(input.envelope, access.profile.id);
   const snapshot = signed && parseSavedSnapshot(signed);
   const checkpoints = snapshot && guideCheckpoints(snapshot.guide);
   if (!snapshot || !checkpoints) return json({ code: 'input' }, 400);
   checkpoint = checkpoints.find(c => c.id === input.checkpoint);
   language = snapshot.language; task = snapshot.guide.title; device = snapshot.device;
 } else checkpoint = adaptiveCheckpoints(language).find(c => c.id === input.checkpoint);
 if (!checkpoint) return json({ code: 'input' }, 400);
 const safeguards = consequentialSafeguards(task, language);
 const admission = await createPrivilegedSupabaseClient().rpc('admit_companion_ai_message', { p_profile_id: access.profile.id, p_auth_user_id: access.user.id });
 if (admission.error || typeof admission.data !== 'boolean') return json({ code: 'unavailable' }, 503);
 if (!admission.data) return json({ code: 'daily_ai_limit' }, 429);
 // Optional, admin-controlled personalization: only internet provider + Wi-Fi network name, read with the parent's own session (RLS).
 let homeInternet: { provider?: string; wifiNetworkName?: string } | null = null;
 if (settings.behavior.help.knowledge.homeInternet) {
   const home = await access.supabase.from('home_services').select('internet_provider, wifi_network_name').eq('user_id', access.profile.id).maybeSingle();
   const provider = typeof home.data?.internet_provider === 'string' ? home.data.internet_provider.slice(0, 120) : '';
   const wifiNetworkName = typeof home.data?.wifi_network_name === 'string' ? home.data.wifi_network_name.slice(0, 120) : '';
   if (!home.error && (provider || wifiNetworkName)) homeInternet = { ...(provider ? { provider } : {}), ...(wifiNetworkName ? { wifiNetworkName } : {}) };
 }
 const openai = new OpenAI({ apiKey: process.env.OPENAI_API_KEY, timeout: 45000, maxRetries: 0 });
 // Deliberately no general message reads, message writes, memory retrieval or memory extraction.
 const response = await openai.responses.create({ model: settings.ai.help.model, store: false, max_output_tokens: settings.ai.help.maxOutputTokens,
 instructions: composeHelpInstructions(settings, language),
 input: JSON.stringify({ task, safeguards, checkpoint, answer: input.answer, displayedExplanation: checkpoint[input.answer], device, ...(settings.behavior.help.knowledge.preferredName ? { preferredName: access.profile.preferred_name || access.profile.name } : {}), ...(homeInternet ? { homeInternet } : {}), history: input.messages }),
 }, { signal: AbortSignal.any([request.signal, AbortSignal.timeout(settings.ai.help.timeoutSeconds * 1000)]) });
 if (response.status !== 'completed' || !response.output_text.trim() || response.output_text.length > 2000) return json({ code: 'unavailable' }, 502);
 return json({ reply: response.output_text });
 } catch { return json({ code: 'unavailable' }, 503); }
}
