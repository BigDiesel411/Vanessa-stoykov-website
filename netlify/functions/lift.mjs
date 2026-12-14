// Lift quiz API (/api/lift) for the before/after "Give your people a lift"
// pulse at Vanessa's workplace sessions.
//
// Stores ANONYMOUS answers only: five 1-5 scores, the round (before/after)
// and a timestamp. No names, emails, IP addresses or device IDs are kept.
// Each answer is its own Netlify Blobs entry, so a room full of people
// submitting at once can't overwrite each other.
//
//   GET  /api/lift?s=CODE                 -> { phase, before:{n,q[]}, after:{n,q[]} }
//   POST /api/lift  {s, phase, a:[5 ints]} -> records one response
//   POST /api/lift  {s, action:"phase", phase:"before"|"after"} -> presenter switches round
//   GET  /api/lift?current=1               -> { s } the session the presenter opened last (12 hours)
//   POST /api/lift  {s, action:"delete"}   -> permanently deletes that session's answers
//   GET  /api/lift?list=1                  -> { sessions:[codes] } for the past-sessions list
//   POST /api/lift  {s, action:"current"}  -> presenter makes this the session that the
//                                             permanent QR code (vanessastoykov.com.au/lift) opens

import { getStore } from "@netlify/blobs";

const Q = 5;
const PHASES = ["before", "after"];
const json = (body, status = 200) =>
  new Response(JSON.stringify(body), {
    status,
    headers: { "content-type": "application/json", "cache-control": "no-store" },
  });

const cleanCode = (s) => {
  const v = String(s || "").toLowerCase().trim();
  return /^[a-z0-9-]{1,40}$/.test(v) ? v : null;
};

const emptyRound = () => ({ n: 0, q: Array.from({ length: Q }, () => [0, 0, 0, 0, 0]) });

export default async (req) => {
  const store = getStore({ name: "lift", consistency: "strong" });
  const url = new URL(req.url);

  if (req.method === "GET" && url.searchParams.has("current")) {
    // A session opened on the results page stays live for 12 hours.
    const cur = (await store.get("_current", { type: "json" })) || {};
    const fresh = cur.s && cur.t && Date.now() - cur.t < 12 * 3600 * 1000;
    return json({ s: fresh ? cur.s : null });
  }

  if (req.method === "GET" && url.searchParams.has("list")) {
    // Session codes that have answers, for the "past sessions" list.
    const { directories } = await store.list({ directories: true });
    return json({ sessions: (directories || []).map((d) => d.replace(/\/$/, "")).filter((d) => cleanCode(d)).sort().reverse() });
  }

  if (req.method === "GET") {
    const s = cleanCode(url.searchParams.get("s"));
    if (!s) return json({ error: "Missing or invalid session code" }, 400);
    const meta = (await store.get(`${s}/_meta`, { type: "json" })) || {};
    // phaseSet: Vanessa switched the round herself on the results page.
    // Without it, phones decide (hands-free mode, see lift/index.html).
    const out = { phase: meta.phase || "before", phaseSet: !!meta.phase, firstAt: null, before: emptyRound(), after: emptyRound() };
    const { blobs } = await store.list({ prefix: `${s}/r/` });
    const rows = await Promise.all(blobs.map((b) => store.get(b.key, { type: "json" })));
    for (const r of rows) {
      if (!r || !PHASES.includes(r.p) || !Array.isArray(r.a)) continue;
      const round = out[r.p];
      round.n += 1;
      if (r.p === "before" && r.t && (!out.firstAt || r.t < out.firstAt)) out.firstAt = r.t;
      r.a.forEach((v, i) => {
        if (i < Q && v >= 1 && v <= 5) round.q[i][v - 1] += 1;
      });
    }
    return json(out);
  }

  if (req.method === "POST") {
    let body;
    try {
      body = await req.json();
    } catch {
      return json({ error: "Bad request" }, 400);
    }
    const s = cleanCode(body.s);
    if (!s) return json({ error: "Missing or invalid session code" }, 400);

    if (body.action === "delete") {
      // Permanently removes every answer and setting for this session.
      const { blobs } = await store.list({ prefix: `${s}/` });
      await Promise.all(blobs.map((b) => store.delete(b.key)));
      const cur = (await store.get("_current", { type: "json" })) || {};
      if (cur.s === s) await store.delete("_current");
      return json({ ok: true, deleted: blobs.length });
    }

    if (body.action === "current") {
      await store.setJSON("_current", { s, t: Date.now() });
      return json({ ok: true, s });
    }

    if (body.action === "phase") {
      if (!PHASES.includes(body.phase)) return json({ error: "Bad round" }, 400);
      await store.setJSON(`${s}/_meta`, { phase: body.phase, t: Date.now() });
      return json({ ok: true, phase: body.phase });
    }

    const phase = body.phase;
    const a = body.a;
    if (!PHASES.includes(phase)) return json({ error: "Bad round" }, 400);
    if (!Array.isArray(a) || a.length !== Q || !a.every((v) => Number.isInteger(v) && v >= 1 && v <= 5)) {
      return json({ error: "Please answer all five questions" }, 400);
    }
    const id = `${Date.now().toString(36)}-${crypto.randomUUID().slice(0, 8)}`;
    await store.setJSON(`${s}/r/${phase}-${id}`, { p: phase, a, t: Date.now() });
    return json({ ok: true });
  }

  return json({ error: "Method not allowed" }, 405);
};

export const config = { path: "/api/lift" };
