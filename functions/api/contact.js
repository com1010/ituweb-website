/* ITUweb contact storage webhook.
   Receives submissions from FormSubmit (_webhook) and stores them in D1.
   FormSubmit payload shape: { "form_data": { name, email, service, message, ... } }
   Also accepts a direct JSON POST with fields at the top level. */

function clean(value, max) {
  if (typeof value !== "string") return "";
  return value.trim().slice(0, max);
}

export async function onRequestPost({ request, env }) {
  var data;
  try {
    data = await request.json();
  } catch (e) {
    return new Response(JSON.stringify({ ok: false, error: "Invalid request." }), { status: 400,
      headers: { "Content-Type": "application/json" } });
  }

  var f = data.form_data || data;
  var name = clean(f.name, 120);
  var email = clean(f.email, 180);
  var service = clean(f.service, 200);
  var message = clean(f.message, 5000);

  if (!name && !email && !message) {
    return new Response(JSON.stringify({ ok: false, error: "Empty submission." }), { status: 400,
      headers: { "Content-Type": "application/json" } });
  }

  if (env.ituweb_users) {
    try {
      var id = "contact_" + Date.now().toString(36) + "_" + Math.random().toString(36).slice(2, 10);
      await env.ituweb_users.prepare(
        "INSERT INTO contacts (id, name, email, service, message, created_at, email_status) VALUES (?, ?, ?, ?, ?, ?, ?)"
      ).bind(id, name, email, service, message, new Date().toISOString(), "sent").run();
    } catch (e) { /* do not fail the webhook */ }
  }

  return new Response(JSON.stringify({ ok: true }), {
    status: 200,
    headers: { "Content-Type": "application/json" }
  });
}

export async function onRequestOptions() {
  return new Response(null, { status: 204, headers: {
    "Access-Control-Allow-Origin": "*",
    "Access-Control-Allow-Methods": "POST, OPTIONS",
    "Access-Control-Allow-Headers": "Content-Type"
  }});
}
