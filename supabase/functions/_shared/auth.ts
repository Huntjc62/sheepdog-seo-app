// Shared helpers for Sheepdog SEO's edge functions
import { createClient, type SupabaseClient } from "npm:@supabase/supabase-js@2";

export const cors = {
  "Access-Control-Allow-Origin": Deno.env.get("ALLOWED_ORIGIN") ?? "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};

export const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { ...cors, "Content-Type": "application/json" } });

export type Profile = {
  id: string; email: string; full_name: string; role: "admin" | "manager" | "editor" | "viewer";
  perms: Record<string, boolean>; all_sites: boolean; status: "active" | "suspended";
};

export const PERMS = ["spend_credits", "edit_settings", "edit_keywords", "download_reports", "add_websites", "see_plan"] as const;
const DEFAULTS: Record<string, string[]> = {
  admin: [...PERMS],
  manager: ["spend_credits", "edit_settings", "edit_keywords", "download_reports", "add_websites", "see_plan"],
  editor: ["edit_keywords", "download_reports"],
  viewer: ["download_reports"],
};
export const hasPerm = (p: Profile, name: string) =>
  p.role === "admin" ? true : (typeof p.perms?.[name] === "boolean" ? p.perms[name] : DEFAULTS[p.role]?.includes(name) ?? false);

/** The service-role client (bypasses row level security: use only after checking the caller). */
export const admin = (): SupabaseClient =>
  createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!, { auth: { persistSession: false } });

/** Who is calling, from their access token, with their active profile. */
export async function caller(req: Request): Promise<{ profile: Profile } | { error: Response }> {
  const token = (req.headers.get("Authorization") ?? "").replace(/^Bearer\s+/i, "");
  if (!token) return { error: json({ error: "Please sign in." }, 401) };
  const sb = admin();
  const { data: u, error } = await sb.auth.getUser(token);
  if (error || !u?.user) return { error: json({ error: "Your session has expired. Please sign in again." }, 401) };
  const { data: p } = await sb.from("profiles").select("*").eq("id", u.user.id).maybeSingle();
  if (!p || p.status !== "active") return { error: json({ error: "Your account is suspended. Contact your admin." }, 403) };
  return { profile: p as Profile };
}
