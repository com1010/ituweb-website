/* ITUweb contact endpoint.
   Native email flow: the browser opens the visitor's own mail client via a
   mailto: link (see js/main.js). This function just validates and records the
   enquiry in D1 as a backup log. No third-party form/email service is used. */

function clean(value, max) {
  if (typeof value !== "string") return "";
  return value.trim().slice(0, max);
}

function jsonResponse(data, status) {
  return new Response(JSON.stringify(data), {
    status: status,
    headers: { "Content-Type": "application/json; charset=utf-8" },
  });
}

async function store(env, fields, emailStatus) {
  if (!env.ituweb_users) return;
  try {
    const id = "contact_" + Date.now().toString(36) + "_" + Math.random().toString(36).slice(2, 10);
    await env.ituweb_users.prepare(
      "INSERT INTO contacts (id, name, email, service, message, created_at, email_status) VALUES (?, ?, ?, ?, ?, ?, ?)"
    ).bind(id, fields.name, fields.email, fields.service, fields.message, new Date().toISOString(), emailStatus).run();
  } catch (e) {
    // Best-effort log; never block the visitor's email flow.
  }
}

export async function onRequestPost({ request, env }) {
  let data;
  try {
    data = await request.json();
  } catch (e) {
    return jsonResponse({ ok: false, error: "Invalid request." }, 400);
  }

  // Accept legacy webhook payloads too, so nothing in flight is lost.
  const f = data.form_data || data;
  const fields = {
    name: clean(f.name, 120),
    email: clean(f.email, 180),
    service: clean(f.service, 200),
    message: clean(f.message, 5000),
  };

  if (!fields.name && !fields.email && !fields.message) {
    return jsonResponse({ ok: false, error: "Empty submission." }, 400);
  }
  if (!fields.name || !fields.email || !fields.message) {
    return jsonResponse({ ok: false, error: "Please complete your name, email and message." }, 400);
  }
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(fields.email)) {
    return jsonResponse({ ok: false, error: "Please enter a valid email address." }, 400);
  }

  await store(env, fields, "pending");
  return jsonResponse({ ok: true }, 200);
}

export async function onRequestOptions() {
  return new Response(null, { status: 204, headers: {
    "Access-Control-Allow-Origin": "https://ituweb.com",
    "Access-Control-Allow-Methods": "POST, OPTIONS",
    "Access-Control-Allow-Headers": "Content-Type"
  }});
}
