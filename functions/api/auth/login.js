import {
  json, normalizeEmail, validEmail, verifyPassword, createSession,
} from "../../_lib/auth.js";

/* Email/password (UserID) sign-in. Verifies the PBKDF2 hash and issues the
   same session cookie used by Google and WeChat sign-in. */
export async function onRequestPost({ request, env }) {
  let body;
  try { body = await request.json(); } catch { return json({ error: "Invalid request" }, 400); }

  const email = normalizeEmail(body.email);
  const password = (body.password || "").toString();

  if (!validEmail(email) || !password) {
    return json({ error: "Please enter your email and password." }, 400);
  }

  const row = await env.ituweb_users.prepare(
    "SELECT id, email, name, picture, provider, created_at, password_hash FROM users WHERE email = ?"
  ).bind(email).first();

  // Do not reveal whether an email exists; use one generic message.
  const invalid = { error: "Invalid email or password." };
  if (!row || !row.password_hash) return json(invalid, 401);

  const ok = await verifyPassword(password, row.password_hash);
  if (!ok) return json(invalid, 401);

  await env.ituweb_users.prepare(
    "UPDATE users SET last_login_at = ? WHERE id = ?"
  ).bind(new Date().toISOString(), row.id).run();

  const user = {
    id: row.id, email: row.email, name: row.name,
    picture: row.picture, provider: row.provider, created_at: row.created_at,
  };
  const cookie = await createSession(env, user.id);
  return json({ user }, 200, { "Set-Cookie": cookie });
}
