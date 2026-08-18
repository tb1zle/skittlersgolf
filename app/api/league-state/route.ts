import { createClient } from "@supabase/supabase-js";
import { readFile } from "node:fs/promises";

export const runtime = "nodejs";

function database() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const secret = process.env.SUPABASE_SECRET_KEY;
  if (!url || !secret) throw new Error("Supabase environment variables are not configured");
  return createClient(url, secret, { auth: { persistSession: false, autoRefreshToken: false } });
}

export async function GET() {
  try {
    const { data, error } = await database().from("league_state").select("payload, updated_at").eq("id", 1).maybeSingle();
    if (error) throw error;
    return Response.json(data ? { state: data.payload, updatedAt: data.updated_at } : { state: null });
  } catch (error) {
    if (process.env.NODE_ENV === "development") {
      try {
        const snapshot = JSON.parse(await readFile(".local/league-state.json", "utf8"));
        return Response.json({ state: snapshot, updatedAt: null, source: "local-snapshot" });
      } catch {
        // Report the original database error when no local snapshot is available.
      }
    }
    return Response.json({ error: error instanceof Error ? error.message : "Unable to read league state" }, { status: 500 });
  }
}

export async function POST(request: Request) {
  const suppliedKey = request.headers.get("x-organiser-key");
  const expectedKey = process.env.ORGANISER_ACCESS_KEY;
  if (!expectedKey || suppliedKey !== expectedKey) return Response.json({ error: "Incorrect organiser access key" }, { status: 401 });

  try {
    const payload = await request.json();
    const { error } = await database().from("league_state").upsert({ id: 1, payload, updated_at: new Date().toISOString() });
    if (error) throw error;
    return Response.json({ saved: true });
  } catch (error) {
    return Response.json({ error: error instanceof Error ? error.message : "Unable to save league state" }, { status: 500 });
  }
}
