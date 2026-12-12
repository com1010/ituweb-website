import {
  clientId, json, verifyGoogleCredential, hashToken, newToken,
  cookieHeader, SESSION_DAYS, FALLBACK_CLIENT_ID,
} from "../../_lib/auth.js";

export async function onRequestPost({ request, env }) {
  const cid = clientId(env);
  if (!cid || cid === FALLBACK_CLIENT_ID) {
    return json({ error: "Google sign-in is not configured yet. Please contact support." }, 503);
  }

  let body;
  try { body = await request.json(); } catch { return json({ error: "Invalid request" }, 400); }
  const credential = body.credential;
  if (!credential || typeof credential !== "string") {
    return json({ error: "Missing credential" }, 400);
  }

  let profile;
  try {
    profile = await verifyGoogleCredential(credential, cid);
  } catch (e) {
    return json({ error: "Google sign-in failed: " + e.message }, 401);
  }

  const now = new Date().toISOString();
  const id = crypto.randomUUID();

  await env.ituweb_users.prepare(
    `INSERT INTO users (id, google_sub, email, name, picture, provider, created_at, last_login_at)
     VALUES (?, ?, ?, ?, ?, 'google', ?, ?)
     ON CONFLICT(google_sub) DO UPDATE SET
       email = excluded.email, name = excluded.name, picture = excluded.picture,
       last_login_at = excluded.last_login_at`
  ).bind(id, profile.sub, profile.email, profile.name, profile.picture, now, now).run();

  const user = await env.ituweb_users.prepare(
    "SELECT id, email, name, picture, provider, created_at FROM users WHERE google_sub = ?"
  ).bind(profile.sub).first();

  const token = newToken();
  const hash = await hashToken(token);
  const expiresAt = Date.now() + SESSION_DAYS * 24 * 60 * 60 * 1000;
  await env.ituweb_users.prepare(
    "INSERT INTO sessions (token_hash, user_id, expires_at, created_at) VALUES (?, ?, ?, ?)"
  ).bind(hash, user.id, expiresAt, now).run();

  return json({ user }, 200, { "Set-Cookie": cookieHeader(token) });
}
