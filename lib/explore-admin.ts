import 'server-only';
import { createServerSupabaseClient } from './supabase/server';
// Fixed thesis administrators; adding identities requires an explicit owner-reviewed change.
const administratorIds=new Set(['5d324683-522f-46ee-904e-47348d41e7ac','45b994d7-aed7-4f03-97c8-f7a6f51ae9d9']);
export async function resolveExploreAdmin() {
 try {
  const supabase = await createServerSupabaseClient();
  const { data, error } = await supabase.auth.getUser();
  if (error || !data.user || data.user.is_anonymous !== false || !administratorIds.has(data.user.id)) return null;
  const role = await supabase.rpc('is_explore_admin');
  return !role.error && role.data === true ? { supabase, user: data.user } : null;
 } catch { return null; }
}
