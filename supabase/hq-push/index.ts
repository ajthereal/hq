// Edge function `hq-push` (verify_jwt false), in the Supabase project "transformwithst". Reference copy, deploy with the Supabase MCP.
// HQ's Apps Script (notify.gs) calls it with POST {secret, subs:[{endpoint, keys}], title, body, url, tag}
// and it sends one Web Push to every subscription. It stores nothing.
// The secret IS the HQ VAPID private key. It lives only in AJ's Apps Script; this file keeps only its SHA-256,
// so no Supabase secret has to be set and nothing secret is in the repo.
// Returns {sent, gone:[endpoints that answered 404/410], errors:[...]}.
import webpush from "npm:web-push@3";

const VAPID_PUBLIC = "BOiW1tblq4i3f9gsEW0Li0tMDPFFoYN-HuFxlf2xSx3Bk8nDBpfdGDuq8_myJcccqa24mXtbJFkd7w_2HB1eucE";
const SECRET_SHA256 = "0d8c33dbc89c29973b336ccb00bee99344491596c76c161ea6a03cdf534d4c8f";
const SUBJECT = "mailto:hq-notify@example.com";

const json = (b: unknown, status = 200) => new Response(JSON.stringify(b), { status, headers: { "Content-Type": "application/json" } });
const hex = async (s: string) => Array.from(new Uint8Array(await crypto.subtle.digest("SHA-256", new TextEncoder().encode(s)))).map((x) => x.toString(16).padStart(2, "0")).join("");
function same(a: string, b: string) { // constant time
  if (a.length !== b.length) return false;
  let d = 0; for (let i = 0; i < a.length; i++) d |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return d === 0;
}

Deno.serve(async (req) => {
  if (req.method !== "POST") return json({ error: "Use POST." }, 405);
  let b: Record<string, any> = {};
  try { b = await req.json(); } catch { return json({ error: "Bad request." }, 400); }
  const secret = typeof b.secret === "string" ? b.secret : "";
  if (!secret || !same(await hex(secret), SECRET_SHA256)) return json({ error: "Wrong secret." }, 401);
  const subs = Array.isArray(b.subs) ? b.subs.filter((s: any) => s && typeof s.endpoint === "string" && s.keys && s.keys.p256dh && s.keys.auth) : [];
  if (!subs.length) return json({ sent: 0, gone: [], errors: [], note: "No subscriptions." });
  try { webpush.setVapidDetails(SUBJECT, VAPID_PUBLIC, secret); }
  catch (e) { return json({ error: "Push keys did not load: " + String((e as Error).message || e).slice(0, 100) }, 500); }
  const payload = JSON.stringify({ title: String(b.title || "HQ").slice(0, 120), body: String(b.body || "").slice(0, 400), url: String(b.url || "./"), tag: String(b.tag || "") });
  let sent = 0; const gone: string[] = []; const errors: string[] = [];
  await Promise.all(subs.map(async (s: any) => {
    try { await webpush.sendNotification({ endpoint: s.endpoint, keys: { p256dh: s.keys.p256dh, auth: s.keys.auth } }, payload, { TTL: 86400, urgency: "high" }); sent++; }
    catch (e: any) {
      if (e?.statusCode === 404 || e?.statusCode === 410) gone.push(s.endpoint);
      else errors.push(String(e?.statusCode ? "HTTP " + e.statusCode + " " + (e.body || "") : e?.message || e).slice(0, 120));
    }
  }));
  return json({ sent, gone, errors });
});
