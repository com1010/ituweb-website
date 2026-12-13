/* Live Hong Kong company name search proxy.
   Source: Hong Kong Companies Registry open data via DATA.GOV.HK
   https://data.cr.gov.hk/cr/api/api/v1/api_builder/json/local/search

   The upstream API sends no Access-Control-Allow-Origin header, so browser
   JavaScript cannot call it directly. This Pages Function proxies the request,
   caches the response and normalises the fields. */

import { json } from "../_lib/auth.js";

const CR_BASE = "https://data.cr.gov.hk/cr/api/api/v1/api_builder/json";
const MAX_TERM = 100;
const RESULT_LIMIT = 100;

function text(value) {
  if (typeof value !== "string") return "";
  const trimmed = value.trim();
  if (!trimmed || trimmed.toLowerCase() === "null") return "";
  return trimmed;
}

function normaliseRow(row) {
  return {
    brn: text(row.Brn),
    nameEn: text(row.English_Company_Name),
    nameZh: text(row.Chinese_Company_Name),
    address: text(row.Address_of_Registered_Office),
    companyType: text(row.Company_Type),
    incorporationDate: text(row.Date_of_Incorporation),
  };
}

async function queryRegistry(term, scope) {
  /* Prefix matching is the only reliable operator in the current CR dataset.
     Exact match is applied to these results in normalise stage below. */
  const upstream = new URL(`${CR_BASE}/${scope}/search`);
  upstream.searchParams.set("query[0][key1]", "Comp_name");
  upstream.searchParams.set("query[0][key2]", "begins_with");
  upstream.searchParams.set("query[0][key3]", term);
  upstream.searchParams.set("format", "json");

  const res = await fetch(upstream.toString(), {
    headers: {
      Accept: "application/json, text/plain, */*",
      "Accept-Language": "en-US,en;q=0.9",
      "User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36",
      Referer: "https://www.cr.gov.hk/",
    },
    signal: AbortSignal.timeout(15000),
  });
  const body = await res.text();

  if (res.ok) {
    try {
      const parsed = JSON.parse(body);
      return { results: Array.isArray(parsed) ? parsed : [] };
    } catch (error) {
      throw new Error("Companies Registry returned an unreadable response");
    }
  }

  /* The CR API responds with HTTP 400 and a maintenance HTML page when there
     are no matching live companies. Treat that specific case as zero results
     rather than an outage, so the availability check still works. */
  if (res.status === 400 && /Maintenance Page For CR Portal/i.test(body)) {
    return { results: [] };
  }

  throw new Error(`Companies Registry error (${res.status})`);
}

export async function onRequestGet({ request }) {
  const url = new URL(request.url);
  const term = (url.searchParams.get("q") || "").trim();

  if (term.length < 2) {
    return json({ ok: false, error: "Please enter at least 2 characters.", results: [] }, 400);
  }
  if (term.length > MAX_TERM) {
    return json({ ok: false, error: "Please enter no more than 100 characters.", results: [] }, 400);
  }

  const scope = url.searchParams.get("scope") === "nonlocal" ? "nonlocal" : "local";
  const match = url.searchParams.get("match") === "equal" ? "equal" : "begins_with";

  try {
    const upstream = await queryRegistry(term, scope);
    let results = upstream.results
      .map(normaliseRow)
      .filter((row) => row.nameEn || row.nameZh);

    if (match === "equal") {
      const needle = term.toLowerCase().replace(/\s+/g, " ").trim();
      const equalTo = (value) => value.toLowerCase().replace(/\s+/g, " ").trim() === needle;
      results = results.filter((row) => equalTo(row.nameEn) || equalTo(row.nameZh));
    }

    const total = results.length;
    results = results.slice(0, RESULT_LIMIT);

    return json(
      {
        ok: true,
        query: term,
        scope,
        match,
        total,
        results,
      },
      200,
      { "Cache-Control": "public, max-age=3600" }
    );
  } catch (error) {
    return json(
      {
        ok: false,
        error: error && error.message ? error.message : "Unable to reach the Companies Registry.",
        results: [],
      },
      502,
      { "Cache-Control": "no-store" }
    );
  }
}
