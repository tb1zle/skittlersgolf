import { createClient } from "@supabase/supabase-js";
import { readFile } from "node:fs/promises";
import { after } from "next/server";
import { sendResultsNotification } from "@/lib/webPush";

export const runtime = "nodejs";

const projectUrl = "https://klakafbtcxhdatbrwdxc.supabase.co";
const publishableKey = "sb_publishable_vavSM0l9sseUi57cy-mAzA_xyWwZjth";

function database(key: string) {
  return createClient(projectUrl, key, { auth: { persistSession: false, autoRefreshToken: false } });
}

function writeDatabase() {
  const secret = process.env.SUPABASE_SECRET_KEY;
  if (!secret) throw new Error("Supabase secret key is not configured");
  return database(secret);
}

export async function GET() {
  try {
    const { data, error } = await database(publishableKey).from("league_state").select("payload, updated_at").eq("id", 1).maybeSingle();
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
    console.error("[league-state] read failed", error);
    return Response.json({ error: "Unable to read league state" }, { status: 500 });
  }
}

export async function POST(request: Request) {
  const suppliedKey = request.headers.get("x-organiser-key");
  const expectedKey = process.env.ORGANISER_ACCESS_KEY;
  if (!expectedKey || suppliedKey !== expectedKey) return Response.json({ error: "Incorrect organiser access key" }, { status: 401 });

  try {
    const payload = await request.json();
    const database = writeDatabase();
    const { data: previous } = await database.from("league_state").select("payload").eq("id", 1).maybeSingle();
    const { error } = await database.from("league_state").upsert({ id: 1, payload, updated_at: new Date().toISOString() });
    if (error) throw error;
    if (typeof payload?.currentWeek === "number" && payload.currentWeek > (previous?.payload?.currentWeek ?? 0)) after(() => sendResultsNotification());
    return Response.json({ saved: true });
  } catch (error) {
    return Response.json({ error: error instanceof Error ? error.message : "Unable to save league state" }, { status: 500 });
  }
}
