import {
  json, normalizeEmail, validEmail, hashPassword, createSession,
} from "../../_lib/auth.js";

/* Email/password (UserID) registration. Creates a real account, mirrors the
   Google sign-up flow, and issues the same session cookie. */
export async function onRequestPost({ request, env }) {
  let body;
  try { body = await request.json(); } catch { return json({ error: "Invalid request" }, 400); }

  const name = (body.name || "").toString().trim();
  const email = normalizeEmail(body.email);
  const password = (body.password || "").toString();

  if (!name) return json({ error: "Please enter your full name." }, 400);
  if (name.length > 120) return json({ error: "Name is too long." }, 400);
  if (!validEmail(email)) return json({ error: "Please enter a valid email address." }, 400);
  if (password.length < 8) return json({ error: "Password must be at least 8 characters." }, 400);
  if (password.length > 200) return json({ error: "Password is too long." }, 400);

  const existing = await env.ituweb_users.prepare(
    "SELECT id FROM users WHERE email = ?"
  ).bind(email).first();
  if (existing) {
    return json({ error: "An account with this email already exists. Try signing in instead." }, 409);
  }

  const now = new Date().toISOString();
  const id = crypto.randomUUID();
  const hash = await hashPassword(password);

  try {
    await env.ituweb_users.prepare(
      `INSERT INTO users (id, email, name, password_hash, provider, created_at, last_login_at)
       VALUES (?, ?, ?, ?, 'email', ?, ?)`
    ).bind(id, email, name, hash, now, now).run();
  } catch (e) {
    // Unique constraint race: email was registered between the check and insert.
    return json({ error: "An account with this email already exists. Try signing in instead." }, 409);
  }

  const user = await env.ituweb_users.prepare(
    "SELECT id, email, name, picture, provider, created_at FROM users WHERE id = ?"
  ).bind(id).first();

  const cookie = await createSession(env, user.id);
  return json({ user }, 200, { "Set-Cookie": cookie });
}
