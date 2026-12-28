// Home page picks API (/api/home-picks), used by the editor at /editor/.
//
// Vanessa chooses the lead story, four featured stories and up to four
// Editor's Picks. They're stored in Netlify Blobs (store "home", key
// "picks") and applied to the home page by netlify/edge-functions/home-picks.js.
//
//   GET  /api/home-picks                                  -> { picks|null, updated|null }
//   POST /api/home-picks {passcode, picks:{lead,featured[],picks[]}} -> saves
//   POST /api/home-picks {passcode, action:"reset"}       -> back to data/home-picks.json
//
// Saving needs the passcode in the HOME_EDITOR_PASSCODE environment variable
// (Netlify > Site configuration > Environment variables). Until it is set,
// nothing can be saved.

import { getStore } from "@netlify/blobs";
import { cleanPicks } from "../../scripts/home-render.mjs";

const json = (body, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { "content-type": "application/json", "cache-control": "no-store" } });

function same(a, b) {
  const x = new TextEncoder().encode(String(a)), y = new TextEncoder().encode(String(b));
  let d = x.length ^ y.length;
  for (let i = 0; i < Math.max(x.length, y.length); i++) d |= (x[i] || 0) ^ (y[i] || 0);
  return d === 0;
}

export default async (req) => {
  const store = getStore({ name: "home", consistency: "strong" });
  if (req.method === "GET") {
    const v = await store.get("picks", { type: "json" });
    return json({ picks: v?.picks || null, updated: v?.updated || null });
  }
  if (req.method !== "POST") return json({ error: "method" }, 405);
  const secret = process.env.HOME_EDITOR_PASSCODE;
  if (!secret) return json({ error: "The editor passcode hasn't been set up yet (HOME_EDITOR_PASSCODE in Netlify)." }, 503);
  let body;
  try { body = await req.json(); } catch { return json({ error: "bad request" }, 400); }
  if (!same(body?.passcode || "", secret)) {
    await new Promise((r) => setTimeout(r, 800));
    return json({ error: "That passcode isn't right." }, 401);
  }
  if (body.action === "reset") { await store.delete("picks"); return json({ ok: true, picks: null }); }
  const list = await fetch(new URL("/assets/home/articles.json", req.url)).then((r) => r.json());
  const picks = cleanPicks(body.picks, list);
  if (!picks.lead) return json({ error: "Choose a lead story." }, 400);
  const updated = new Date().toISOString();
  await store.setJSON("picks", { picks, updated });
  return json({ ok: true, picks, updated });
};

export const config = { path: "/api/home-picks" };
