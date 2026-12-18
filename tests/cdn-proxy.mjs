// Minimal CDN stand-in: caches GET responses for public paths, honouring
// s-maxage + stale-while-revalidate, so we can measure what the edge buys us.
import http from "node:http";
const UP = process.env.UP || "http://127.0.0.1:3000";
const PORT = Number(process.env.PORT || 3100);
const cache = new Map();
const ttl = (cc) => {
  const m = /s-maxage=(\d+)/.exec(cc || "");
  const swr = /stale-while-revalidate=(\d+)/.exec(cc || "");
  return { fresh: m ? Number(m[1]) * 1000 : 0, stale: swr ? Number(swr[1]) * 1000 : 0 };
};
http.createServer(async (req, res) => {
  const key = req.url;
  const hit = cache.get(key);
  const now = Date.now();
  if (hit && now - hit.at < hit.fresh + hit.stale) {
    if (now - hit.at >= hit.fresh) {
      // serve stale, refresh in the background
      fetch(UP + key).then(async (r) => {
        const body = Buffer.from(await r.arrayBuffer());
        const { fresh, stale } = ttl(r.headers.get("cache-control"));
        if (fresh > 0) cache.set(key, { body, at: Date.now(), fresh, stale, headers: r.headers });
      }).catch(() => {});
    }
    res.writeHead(hit.status, { "content-type": hit.ctype, "x-cache": "HIT" });
    return res.end(hit.body);
  }
  const r = await fetch(UP + key).catch(() => null);
  if (!r) { res.writeHead(502); return res.end("bad gateway"); }
  const body = Buffer.from(await r.arrayBuffer());
  const { fresh, stale } = ttl(r.headers.get("cache-control"));
  const ctype = r.headers.get("content-type") || "text/html";
  if (fresh > 0) cache.set(key, { body, at: now, fresh, stale, status: r.status, ctype });
  res.writeHead(r.status, { "content-type": ctype, "x-cache": "MISS" });
  res.end(body);
}).listen(PORT, () => console.log("cdn-proxy on", PORT));
