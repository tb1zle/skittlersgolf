import { env } from "cloudflare:workers";

const createSql = `CREATE TABLE IF NOT EXISTS league_state (
  id INTEGER PRIMARY KEY,
  payload TEXT NOT NULL,
  updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
)`;

export async function GET() {
  await env.DB.prepare(createSql).run();
  const row = await env.DB.prepare("SELECT payload, updated_at FROM league_state WHERE id = 1").first<{payload:string;updated_at:string}>();
  return Response.json(row ? { state: JSON.parse(row.payload), updatedAt: row.updated_at } : { state: null });
}

export async function POST(request: Request) {
  const payload = await request.json();
  await env.DB.prepare(createSql).run();
  await env.DB.prepare("INSERT INTO league_state (id, payload, updated_at) VALUES (1, ?, CURRENT_TIMESTAMP) ON CONFLICT(id) DO UPDATE SET payload = excluded.payload, updated_at = CURRENT_TIMESTAMP").bind(JSON.stringify(payload)).run();
  return Response.json({ saved: true });
}
