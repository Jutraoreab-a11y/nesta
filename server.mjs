// Serveur FOSTA (Node, sans dépendance) : fichiers publics, /api/config, HTTPS forcé et en-têtes de sécurité.
import http from "node:http";
import { readFileSync } from "node:fs";
import { gzipSync } from "node:zlib";
import { GET as config } from "./api/config.mjs";

const HTML = "text/html; charset=utf-8", JS = "text/javascript; charset=utf-8";
// Seuls ces fichiers sont publics : tout le reste du dépôt répond 404.
const FICHIERS = Object.fromEntries(
  [["/", "index.html", HTML], ["/app.js", "app.js", JS], ["/compte.js", "compte.js", JS], ["/espaces.js", "espaces.js", JS],
   ["/favicon.ico", "favicon.ico", "image/x-icon"], ["/icon-192.png", "icon-192.png", "image/png"], ["/apple-touch-icon.png", "apple-touch-icon.png", "image/png"]].map(([url, nom, type]) => {
    const brut = readFileSync(new URL(nom, import.meta.url));
    return [url, { type, brut, gz: gzipSync(brut) }];
  }),
);

let base = "";
try { base = new URL(process.env.SUPABASE_URL).origin; } catch {}
const ENTETES = {
  "Content-Security-Policy": [
    "default-src 'self'",
    "script-src 'self'",
    "style-src 'self' 'unsafe-inline' https://fonts.googleapis.com",
    "font-src https://fonts.gstatic.com",
    "img-src 'self' data:",
    `connect-src 'self' ${base}`.trim(),
    "object-src 'none'", "base-uri 'none'", "form-action 'self'", "frame-ancestors 'none'",
  ].join("; "),
  "Strict-Transport-Security": "max-age=31536000",
  "X-Content-Type-Options": "nosniff",
  "X-Frame-Options": "DENY",
  "Referrer-Policy": "strict-origin-when-cross-origin",
  "Permissions-Policy": "camera=(), microphone=(), geolocation=(), payment=()",
};

http.createServer(async (req, res) => {
  try {
    for (const [k, v] of Object.entries(ENTETES)) res.setHeader(k, v);
    const hote = req.headers.host || "";
    // Caddy indique le protocole d'origine ; les contrôles internes de l'hébergeur n'en ont pas et passent.
    if (req.headers["x-forwarded-proto"] === "http" && /^[a-z0-9.-]+$/i.test(hote)) {
      res.writeHead(308, { Location: `https://${hote}${String(req.url).startsWith("/") ? req.url : "/"}` });
      return res.end();
    }
    if (req.method !== "GET" && req.method !== "HEAD") { res.writeHead(405, { Allow: "GET, HEAD" }); return res.end(); }
    const chemin = new URL(req.url, "http://local").pathname;
    if (chemin === "/api/config") {
      const r = config();
      res.writeHead(r.status, Object.fromEntries(r.headers));
      return res.end(req.method === "HEAD" ? undefined : await r.text());
    }
    const f = FICHIERS[chemin === "/index.html" ? "/" : chemin];
    if (!f) { res.writeHead(404, { "Content-Type": "text/plain; charset=utf-8" }); return res.end("Page introuvable"); }
    const gz = /\bgzip\b/.test(req.headers["accept-encoding"] || "");
    const corps = gz ? f.gz : f.brut;
    res.writeHead(200, { "Content-Type": f.type, "Content-Length": corps.length, "Cache-Control": "public, max-age=0, must-revalidate", Vary: "Accept-Encoding", ...(gz && { "Content-Encoding": "gzip" }) });
    res.end(req.method === "HEAD" ? undefined : corps);
  } catch (e) {
    console.error("Erreur serveur :", e?.message);
    if (!res.headersSent) res.writeHead(500, { "Content-Type": "text/plain; charset=utf-8" });
    res.end("Erreur du serveur");
  }
}).listen(Number(process.env.PORT || 3000), "0.0.0.0");
