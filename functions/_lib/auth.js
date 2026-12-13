/* Shared auth helpers for ITUweb Pages Functions */

export const SESSION_COOKIE = "ituweb_session";
export const SESSION_DAYS = 30;
export const FALLBACK_CLIENT_ID = "YOUR_GOOGLE_CLIENT_ID.apps.googleusercontent.com";

export function clientId(env) {
  return (env.GOOGLE_CLIENT_ID && env.GOOGLE_CLIENT_ID !== FALLBACK_CLIENT_ID)
    ? env.GOOGLE_CLIENT_ID
    : null;
}

export const WX_STATE_COOKIE = "ituweb_wx_state";

export function wechatConfigured(env) {
  return !!(env.WECHAT_APP_ID && env.WECHAT_APP_SECRET);
}

// WeChat sometimes returns UTF-8 bytes exposed as Latin-1 chars in nickname.
export function decodeWechatText(value) {
  if (!value) return value;
  try {
    var bytes = new Uint8Array(value.length);
    for (var i = 0; i < value.length; i++) bytes[i] = value.charCodeAt(i) & 0xff;
    var decoded = new TextDecoder("utf-8", { fatal: true }).decode(bytes);
    return decoded || value;
  } catch (e) {
    return value;
  }
}

export function htmlPage(title, message) {
  return new Response(
    "<!DOCTYPE html><html lang=\"en\"><head><meta charset=\"utf-8\">" +
    "<meta name=\"viewport\" content=\"width=device-width,initial-scale=1\">" +
    "<title>" + title + " | ITUweb</title>" +
    "<style>body{font-family:Montserrat,Arial,sans-serif;background:#f5f7fb;color:#1f2a44;" +
    "display:flex;align-items:center;justify-content:center;min-height:100vh;margin:0}" +
    ".box{background:#fff;border-radius:16px;padding:40px;max-width:440px;text-align:center;" +
    "box-shadow:0 12px 40px rgba(0,0,0,.08)}h1{color:#7496ee;margin:0 0 12px}" +
    "a{color:#7496ee;text-decoration:none;font-weight:600}</style></head><body>" +
    "<div class=\"box\"><h1>ITUweb</h1><p>" + message + "</p>" +
    "<p><a href=\"/login\">Back to sign in</a></p></div></body></html>",
    { status: 200, headers: { "Content-Type": "text/html; charset=utf-8" } }
  );
}

export function json(data, status = 200, extraHeaders = {}) {
  return new Response(JSON.stringify(data), {
    status,
    headers: { "Content-Type": "application/json; charset=utf-8", ...extraHeaders },
  });
}

function b64urlToBytes(str) {
  let s = str.replace(/-/g, "+").replace(/_/g, "/");
  while (s.length % 4) s += "=";
  const bin = atob(s);
  const out = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i);
  return out;
}

export async function verifyGoogleCredential(credential, expectedClientId) {
  const parts = credential.split(".");
  if (parts.length !== 3) throw new Error("Malformed credential");
  const [headerB64, payloadB64, sigB64] = parts;
  let header, payload;
  try {
    header = JSON.parse(new TextDecoder().decode(b64urlToBytes(headerB64)));
    payload = JSON.parse(new TextDecoder().decode(b64urlToBytes(payloadB64)));
  } catch {
    throw new Error("Malformed credential");
  }

  if (header.alg !== "RS256") throw new Error("Unsupported algorithm");
  if (payload.iss !== "https://accounts.google.com" && payload.iss !== "accounts.google.com") {
    throw new Error("Invalid issuer");
  }
  if (payload.aud !== expectedClientId) throw new Error("Invalid audience");
  if (!payload.email_verified) throw new Error("Email not verified");
  if ((payload.exp || 0) * 1000 < Date.now()) throw new Error("Credential expired");

  const certsRes = await fetch("https://www.googleapis.com/oauth2/v3/certs");
  if (!certsRes.ok) throw new Error("Unable to fetch Google keys");
  const certs = await certsRes.json();
  const jwk = certs.keys.find((k) => k.kid === header.kid);
  if (!jwk) throw new Error("Signing key not found");

  const key = await crypto.subtle.importKey(
    "jwk", jwk,
    { name: "RSASSA-PKCS1-v1_5", hash: "SHA-256" },
    false, ["verify"]
  );
  const signature = b64urlToBytes(sigB64);
  const signedData = new TextEncoder().encode(`${headerB64}.${payloadB64}`);
  const valid = await crypto.subtle.verify("RSASSA-PKCS1-v1_5", key, signature, signedData);
  if (!valid) throw new Error("Invalid signature");

  return {
    sub: payload.sub,
    email: payload.email,
    name: payload.name || payload.email.split("@")[0],
    picture: payload.picture || null,
  };
}

export async function hashToken(token) {
  const data = new TextEncoder().encode(token);
  const digest = await crypto.subtle.digest("SHA-256", data);
  return Array.from(new Uint8Array(digest)).map((b) => b.toString(16).padStart(2, "0")).join("");
}

export function newToken() {
  const bytes = crypto.getRandomValues(new Uint8Array(32));
  return Array.from(bytes).map((b) => b.toString(16).padStart(2, "0")).join("");
}

/* ---- Email/password (UserID) auth helpers ---- */

export function normalizeEmail(value) {
  return (value || "").trim().toLowerCase();
}

export function validEmail(value) {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value) && value.length <= 254;
}

const PBKDF2_ITERATIONS = 100000;

function toHex(buf) {
  return Array.from(new Uint8Array(buf)).map((b) => b.toString(16).padStart(2, "0")).join("");
}

function fromHex(hex) {
  const out = new Uint8Array(hex.length / 2);
  for (let i = 0; i < out.length; i++) out[i] = parseInt(hex.substr(i * 2, 2), 16);
  return out;
}

// Format: pbkdf2$<iterations>$<saltHex>$<hashHex>
export async function hashPassword(password) {
  const salt = crypto.getRandomValues(new Uint8Array(16));
  const key = await crypto.subtle.importKey(
    "raw", new TextEncoder().encode(password), { name: "PBKDF2" }, false, ["deriveBits"]
  );
  const bits = await crypto.subtle.deriveBits(
    { name: "PBKDF2", salt, iterations: PBKDF2_ITERATIONS, hash: "SHA-256" }, key, 256
  );
  return `pbkdf2$${PBKDF2_ITERATIONS}$${toHex(salt)}$${toHex(bits)}`;
}

export async function verifyPassword(password, stored) {
  if (!stored || typeof stored !== "string") return false;
  const parts = stored.split("$");
  if (parts.length !== 4 || parts[0] !== "pbkdf2") return false;
  const iterations = parseInt(parts[1], 10);
  if (!Number.isFinite(iterations) || iterations <= 0) return false;
  const salt = fromHex(parts[2]);
  const expected = fromHex(parts[3]);
  const key = await crypto.subtle.importKey(
    "raw", new TextEncoder().encode(password), { name: "PBKDF2" }, false, ["deriveBits"]
  );
  const bits = await crypto.subtle.deriveBits(
    { name: "PBKDF2", salt, iterations, hash: "SHA-256" }, key, expected.length * 8
  );
  const actual = new Uint8Array(bits);
  let diff = 0;
  for (let i = 0; i < expected.length; i++) diff |= expected[i] ^ actual[i];
  return diff === 0;
}

// Shared session creation: insert a fresh token row and return the Set-Cookie header.
export async function createSession(env, userId) {
  const token = newToken();
  const hash = await hashToken(token);
  const now = new Date().toISOString();
  const expiresAt = Date.now() + SESSION_DAYS * 24 * 60 * 60 * 1000;
  await env.ituweb_users.prepare(
    "INSERT INTO sessions (token_hash, user_id, expires_at, created_at) VALUES (?, ?, ?, ?)"
  ).bind(hash, userId, expiresAt, now).run();
  return cookieHeader(token);
}

export function cookieHeader(token, days = SESSION_DAYS) {
  return `${SESSION_COOKIE}=${token}; Path=/; HttpOnly; Secure; SameSite=Lax; Max-Age=${days * 24 * 60 * 60}`;
}

export function getCookie(request, name) {
  const raw = request.headers.get("Cookie") || "";
  for (const part of raw.split(";")) {
    const [k, ...v] = part.trim().split("=");
    if (k === name) return v.join("=");
  }
  return null;
}

export async function getUserFromRequest(request, env) {
  const token = getCookie(request, SESSION_COOKIE);
  if (!token) return null;
  const hash = await hashToken(token);
  const row = await env.ituweb_users.prepare(
    `SELECT u.id, u.email, u.name, u.picture, u.provider, u.created_at
     FROM sessions s JOIN users u ON u.id = s.user_id
     WHERE s.token_hash = ? AND s.expires_at > ?`
  ).bind(hash, Date.now()).first();
  return row || null;
}
