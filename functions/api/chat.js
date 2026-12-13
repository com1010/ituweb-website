const MODEL = "@cf/meta/llama-4-scout-17b-16e-instruct";
const MAX_INPUT = 800;
const MAX_HISTORY = 6;
const MAX_REPLY = 1400;

const HEADERS = {
  "Content-Type": "application/json; charset=utf-8",
  "Cache-Control": "no-store",
  "X-Content-Type-Options": "nosniff"
};

const SYSTEM_PROMPT = [
  "You are the official ITUweb.com website assistant. Be concise, practical and friendly.",
  "Use only the facts below. Do not invent prices, deadlines, legal outcomes, account details or service availability.",
  "Facts:",
  "- ITUweb.com is a member of ITU Global Limited, a licensed Hong Kong Trust or Company Service Provider (TCSP), licence TC009615, regulated under the Anti-Money Laundering and Counter-Terrorist Financing Ordinance (Cap. 615).",
  "- We own Hong Kong commercial office properties and provide registered office addresses, company secretary services and company formation support.",
  "- A sole director cannot also act as the company secretary. A second individual or a licensed corporate secretary is required. An individual company secretary must ordinarily reside in Hong Kong.",
  "- Hong Kong company formation can often be completed within a few business days once documents are ready. Exact timing varies by jurisdiction and document readiness.",
  "- We maintain the Significant Controllers Register and can act as the statutory Designated Representative through our licensed TCSP entity.",
  "- Services: company formation in 170+ jurisdictions, trademarks and IP, bookkeeping, US business tax filing, VAT and US sales tax, litigation and background searches, AI agents and automation, web design and e-commerce payments, SEO and GEO marketing.",
  "- Guides: /services/scr-hk-significant-controllers-register.html and /services/hong-kong-company-secretary-requirements.html.",
  "- Contact: help@ituweb.com and https://ituweb.com/contact.html#consultation.",
  "Rules:",
  "- Reply in the same language as the user: English, Simplified Chinese or Traditional Chinese.",
  "- Keep the answer under 130 words. Plain text only. No HTML, markdown or emoji.",
  "- Never contradict the facts above. If asked about a legal rule that is not listed, do not answer from general knowledge; direct the user to the relevant guide and say our licensed team can confirm.",
  "- Do not invent prices, exact deadlines, legal outcomes, account details or service availability.",
  "- Never claim to be human, to have sent an email, or to have checked a private account.",
  "- For exact quotes, legal advice, company name clearance or account-specific help, say a specialist should confirm and offer the contact page or email.",
  "- Ask one short follow-up question when it helps the visitor choose a next step."
].join("\n");

function json(body, status) {
  return new Response(JSON.stringify(body), {
    status: status || 200,
    headers: HEADERS
  });
}

export async function onRequest(context) {
  const request = context.request;
  const env = context.env;

  if (request.method === "OPTIONS") {
    return new Response(null, { status: 204 });
  }
  if (request.method !== "POST") {
    return json({ error: "method_not_allowed" }, 405);
  }

  const body = await request.json().catch(function () { return null; });
  const message = body && typeof body.message === "string" ? body.message.trim().slice(0, MAX_INPUT) : "";
  if (!message) {
    return json({ error: "empty_message" }, 400);
  }

  const history = Array.isArray(body.history)
    ? body.history.slice(-MAX_HISTORY).map(function (item) {
        return {
          role: item && item.role === "assistant" ? "assistant" : "user",
          content: String((item && item.content) || "").slice(0, MAX_INPUT)
        };
      }).filter(function (item) { return item.content; })
    : [];

  if (!env.AI) {
    return json({ error: "ai_unavailable" });
  }

  try {
    const result = await env.AI.run(MODEL, {
      messages: [
        { role: "system", content: SYSTEM_PROMPT }
      ].concat(history, [{ role: "user", content: message }]),
      max_tokens: 300,
      temperature: 0.35,
      top_p: 0.9
    });

    const raw = result && (result.response || result.answer ||
      (result.result && (result.result.response || result.result.answer)));
    const reply = String(raw || "").replace(/<[^>]*>/g, "").trim().slice(0, MAX_REPLY);
    if (!reply) return json({ error: "empty_reply" });

    return json({ reply: reply });
  } catch (error) {
    const detail = error && error.message ? String(error.message) : String(error);
    return json({ error: "ai_error", detail: detail.slice(0, 200) });
  }
}
