import "server-only";
import { randomUUID } from "node:crypto";
import { guideCheckpoints } from "./explore-adaptive";
import type { SavedSnapshot } from "./explore-saved";

/** Stage 2 "Ask my caregiver": request parsing, trusted lesson context and response shapes. */
export const HELP_BODY_MAX = 1000;
export const HELP_REQUEST_MAX_BYTES = 300 * 1024; // envelope can be large (signed lesson snapshot)
export const HELP_REPLY_MAX_BYTES = 4 * 1024;
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
export const isUuid = (value: unknown): value is string => typeof value === "string" && UUID.test(value);
export const newRequestId = () => randomUUID();

export type HelpContext = {
  lessonId: string | null;
  lessonTitle: string;
  stepIndex: number;
  stepCount: number;
  stepQuestion: string;
  answer: "yes" | "no" | null;
  shownInstruction: string | null;
  language: "en" | "my";
  device: string;
};

export function cleanBody(value: unknown): string | null {
  if (typeof value !== "string") return null;
  const body = value.trim();
  if (!body || body.length > HELP_BODY_MAX || /[\u0000-\u0008\u000b\u000c\u000e-\u001f\u007f]/.test(body)) return null;
  return body;
}

export type HelpCreateInput = { envelope?: unknown; checkpoint: string; answer: "yes" | "no" | null; message: string; requestId: string };
export function parseHelpCreate(value: unknown): HelpCreateInput | null {
  if (!value || typeof value !== "object" || Array.isArray(value)) return null;
  const v = value as Record<string, unknown>;
  const message = cleanBody(v.message);
  if (!message || !isUuid(v.requestId) || typeof v.checkpoint !== "string" || v.checkpoint.length > 40) return null;
  if (v.answer !== "yes" && v.answer !== "no" && v.answer !== null && v.answer !== undefined) return null;
  return { envelope: v.envelope, checkpoint: v.checkpoint, answer: (v.answer ?? null) as "yes" | "no" | null, message, requestId: v.requestId };
}

/** Rebuild the checkpoint context from a snapshot the caller has verified and approved. */
export function buildHelpContext(input: Pick<HelpCreateInput, "checkpoint" | "answer">, snapshot: SavedSnapshot): HelpContext | null {
  const checkpoints = guideCheckpoints(snapshot.guide);
  const stepIndex = checkpoints?.findIndex(item => item.id === input.checkpoint) ?? -1;
  if (!checkpoints || stepIndex < 0) return null;
  const step = checkpoints[stepIndex];
  const privateLesson = !!snapshot.curated?.privateGrant;
  return {
    lessonId: snapshot.curated?.id ?? snapshot.id,
    lessonTitle: privateLesson ? (snapshot.language === "my" ? "မျှဝေထားသော သင်ခန်းစာ" : "Shared lesson") : snapshot.guide.title.slice(0, 300),
    stepIndex,
    stepCount: checkpoints.length,
    stepQuestion: privateLesson ? (snapshot.language === "my" ? "သင်ခန်းစာ အဆင့်" : "Lesson step") : step.question.slice(0, 1000),
    answer: input.answer,
    shownInstruction: !privateLesson && input.answer ? step[input.answer].slice(0, 4000) : null,
    language: snapshot.language,
    device: snapshot.device,
  };
}

// ---------- response shapes ----------
export type ThreadRow = {
  id: string; profile_id: string; status: "open" | "resolved"; lesson_title: string; step_index: number; step_count: number;
  step_question: string; answer: "yes" | "no" | null; shown_instruction: string | null; language: string; device: string;
  created_at: string; last_message_at: string; caregiver_read_at: string | null; parent_read_at: string | null;
};
export type MessageRow = { id: string; thread_id: string; sender_role: "parent" | "caregiver"; body: string; created_at: string };
export const THREAD_COLUMNS = "id,profile_id,status,lesson_title,step_index,step_count,step_question,answer,shown_instruction,language,device,created_at,last_message_at,caregiver_read_at,parent_read_at";
export const MESSAGE_COLUMNS = "id,thread_id,sender_role,body,created_at";

export type HelpThreadView = {
  id: string; status: "open" | "resolved"; unread: boolean; createdAt: string; lastMessageAt: string;
  context: { lessonTitle: string; step: number; stepCount: number; question: string; answer: "yes" | "no" | null; shownInstruction: string | null; device: string };
  messages: { id: string; from: "parent" | "caregiver"; body: string; createdAt: string }[];
};

/** `viewer` decides which read marker counts as "unread" (never exposes auth ids). */
export function toThreadView(thread: ThreadRow, messages: MessageRow[], viewer: "parent" | "caregiver"): HelpThreadView {
  const readAt = viewer === "parent" ? thread.parent_read_at : thread.caregiver_read_at;
  const other = viewer === "parent" ? "caregiver" : "parent";
  const own = messages.filter(m => m.thread_id === thread.id).sort((a, b) => a.created_at.localeCompare(b.created_at));
  const unread = own.some(m => m.sender_role === other && (!readAt || m.created_at > readAt));
  return {
    id: thread.id, status: thread.status, unread, createdAt: thread.created_at, lastMessageAt: thread.last_message_at,
    context: { lessonTitle: thread.lesson_title, step: thread.step_index + 1, stepCount: thread.step_count, question: thread.step_question, answer: thread.answer, shownInstruction: thread.shown_instruction, device: thread.device },
    messages: own.map(m => ({ id: m.id, from: m.sender_role, body: m.body, createdAt: m.created_at })),
  };
}

/** Maps RPC error codes to HTTP responses. */
export function helpRpcError(code: unknown): { status: number; error: string; code?: string } {
  if (code === "CH429") return { status: 429, code: "help_daily_limit", error: "You have sent many messages today. Please try again tomorrow." };
  if (code === "CH404") return { status: 404, error: "This conversation was not found." };
  if (code === "42501") return { status: 403, error: "You can no longer use this conversation. Please reconnect." };
  if (code === "22023" || code === "23514") return { status: 400, error: "Check the message and try again." };
  return { status: 503, error: "Messages are unavailable right now. Please try again." };
}

/** Reads a JSON body of at most `limit` bytes; null when too large or invalid. */
export async function readJsonBody(request: Request, limit: number): Promise<unknown | undefined> {
  if (request.headers.get("content-type")?.split(";")[0] !== "application/json") return undefined;
  if (Number(request.headers.get("content-length") ?? 0) > limit) return undefined;
  const reader = request.body?.getReader();
  if (!reader) return undefined;
  const chunks: Uint8Array[] = [];
  let size = 0;
  try {
    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      size += value.length;
      if (size > limit) {
        await reader.cancel();
        return undefined;
      }
      chunks.push(value);
    }
    return JSON.parse(Buffer.concat(chunks).toString("utf8"));
  } catch {
    return undefined;
  } finally {
    reader.releaseLock();
  }
}

/** Conversations with at least one caregiver reply after the parent's read marker (badge count). */
export function countParentUnread(threads: { id: string; parent_read_at: string | null }[], caregiverReplies: { thread_id: string; created_at: string }[]): number {
  return threads.filter(thread => caregiverReplies.some(reply => reply.thread_id === thread.id && (!thread.parent_read_at || reply.created_at > thread.parent_read_at))).length;
}
