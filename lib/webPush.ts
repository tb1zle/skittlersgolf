import { createClient } from "@supabase/supabase-js";
import { createPrivateKey, sign } from "node:crypto";

const projectUrl = "https://klakafbtcxhdatbrwdxc.supabase.co";
const publicKey = "BCOlNX_2RpvOi8mF7iW0ZvIiF5oL4OL1wUzRKkVcw8ug4Atwjm5wEs2MLvSnVTFbPP5_X_pCJaft3tTT2FZQbbk";
const encoded = (value: string | Buffer) => Buffer.from(value).toString("base64url");

function authorization(endpoint: string, privateKeyValue: string) {
  const rawPublic = Buffer.from(publicKey, "base64url");
  const key = createPrivateKey({ key: { kty: "EC", crv: "P-256", x: rawPublic.subarray(1, 33).toString("base64url"), y: rawPublic.subarray(33).toString("base64url"), d: privateKeyValue }, format: "jwk" });
  const header = encoded(JSON.stringify({ typ: "JWT", alg: "ES256" }));
  const claims = encoded(JSON.stringify({ aud: new URL(endpoint).origin, exp: Math.floor(Date.now() / 1000) + 43200, sub: "mailto:tmsmith2188@gmail.com" }));
  const token = `${header}.${claims}`;
  const signature = sign("sha256", Buffer.from(token), { key, dsaEncoding: "ieee-p1363" }).toString("base64url");
  return `vapid t=${token}.${signature}, k=${publicKey}`;
}

export async function sendResultsNotification() {
  const secret = process.env.SUPABASE_SECRET_KEY;
  const privateKey = process.env.VAPID_PRIVATE_KEY;
  if (!secret || !privateKey) { console.warn("[push] notification skipped: server keys are not configured"); return; }
  const database = createClient(projectUrl, secret, { auth: { persistSession: false, autoRefreshToken: false } });
  const { data, error } = await database.from("push_subscriptions").select("endpoint");
  if (error) throw error;
  await Promise.allSettled((data ?? []).map(async ({ endpoint }) => {
    const response = await fetch(endpoint, { method: "POST", headers: { Authorization: authorization(endpoint, privateKey), TTL: "86400" } });
    if (response.status === 404 || response.status === 410) await database.from("push_subscriptions").delete().eq("endpoint", endpoint);
    else if (!response.ok) throw new Error(`Push service returned ${response.status}`);
  }));
}
