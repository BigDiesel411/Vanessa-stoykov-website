// Applies Vanessa's home page picks (chosen at /editor/, stored by
// /api/home-picks) to the home page as it is served, so a change shows
// straight away without redeploying the site. If there are no saved picks,
// or anything goes wrong, the page is served exactly as built.
import { getStore } from "@netlify/blobs";
import { renderAll, inject, cleanPicks } from "../../scripts/home-render.mjs";

export default async (req, context) => {
  const res = await context.next();
  try {
    const type = res.headers.get("content-type") || "";
    if (res.status !== 200 || !type.includes("text/html")) return res;
    const saved = await getStore("home").get("picks", { type: "json" });
    if (!saved?.picks) return res;
    const [html, list] = await Promise.all([
      res.clone().text(),
      fetch(new URL("/assets/home/articles.json", req.url)).then((r) => r.json()),
    ]);
    if (!html.includes("<!-- home:top:start -->")) return res;
    const out = inject(html, renderAll(list, cleanPicks(saved.picks, list)));
    const headers = new Headers(res.headers);
    headers.delete("content-length");
    headers.set("cache-control", "public, max-age=0, must-revalidate");
    return new Response(out, { status: 200, headers });
  } catch (e) {
    console.error("home-picks edge function:", e);
    return res;
  }
};

export const config = { path: ["/", "/Homepage.dc.html", "/Homepage.dc", "/homepage.dc", "/homepage.dc.html"] };
