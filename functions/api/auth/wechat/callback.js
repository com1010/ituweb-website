import {
  wechatConfigured, getCookie, WX_STATE_COOKIE, decodeWechatText, htmlPage,
  json, newToken, hashToken, cookieHeader, SESSION_DAYS,
} from "../../../_lib/auth.js";

/* Step 2: WeChat redirects here with ?code=...&state=... after the QR scan.
   Exchange the code for an access token, fetch the profile, upsert the user,
   create a session and redirect to the account page. */
export async function onRequestGet({ request, env }) {
  const clearState = WX_STATE_COOKIE + "=; Path=/; HttpOnly; Secure; SameSite=Lax; Max-Age=0";

  if (!wechatConfigured(env)) {
    return htmlPage("WeChat sign-in unavailable", "WeChat sign-in is not configured yet. Please use email or Google sign-in.", false);
  }

  const url = new URL(request.url);
  const code = url.searchParams.get("code");
  const state = url.searchParams.get("state");
  const expected = getCookie(request, WX_STATE_COOKIE);

  if (!code) {
    return htmlPage("Sign-in cancelled", "WeChat sign-in was cancelled. Please try again.", false);
  }
  if (!state || !expected || state !== expected) {
    return htmlPage("Invalid sign-in request", "The sign-in session expired or was invalid. Please try again.", false);
  }

  let tokenData;
  try {
    const params = new URLSearchParams({
      appid: env.WECHAT_APP_ID,
      secret: env.WECHAT_APP_SECRET,
      code: code,
      grant_type: "authorization_code",
    });
    const res = await fetch("https://api.weixin.qq.com/sns/oauth2/access_token?" + params.toString());
    tokenData = await res.json();
  } catch (e) {
    return htmlPage("Sign-in failed", "Unable to contact WeChat. Please try again.", false);
  }

  if (!tokenData || tokenData.errcode || !tokenData.access_token || !tokenData.openid) {
    const msg = tokenData && tokenData.errmsg ? "WeChat: " + tokenData.errmsg : "The WeChat authorization code was invalid or expired.";
    return htmlPage("Sign-in failed", msg, false);
  }

  let profile = {};
  try {
    const infoParams = new URLSearchParams({
      access_token: tokenData.access_token,
      openid: tokenData.openid,
      lang: "zh_CN",
    });
    const infoRes = await fetch("https://api.weixin.qq.com/sns/userinfo?" + infoParams.toString());
    profile = await infoRes.json();
  } catch (e) {
    profile = {};
  }

  const openid = tokenData.openid;
  const unionid = tokenData.unionid || profile.unionid || null;
  const name = decodeWechatText(profile.nickname) || "WeChat user";
  let picture = profile.headimgurl || null;
  if (picture && picture.indexOf("http://") === 0) picture = "https://" + picture.substring(7);

  const now = new Date().toISOString();
  const existing = await env.ituweb_users.prepare(
    "SELECT id FROM users WHERE wechat_openid = ?"
  ).bind(openid).first();

  let user;
  if (existing) {
    await env.ituweb_users.prepare(
      `UPDATE users SET wechat_unionid = ?, name = ?, picture = ?, provider = 'wechat', last_login_at = ? WHERE id = ?`
    ).bind(unionid, name, picture, now, existing.id).run();
    user = await env.ituweb_users.prepare(
      "SELECT id, email, name, picture, provider, created_at FROM users WHERE id = ?"
    ).bind(existing.id).first();
  } else {
    const id = crypto.randomUUID();
    await env.ituweb_users.prepare(
      `INSERT INTO users (id, wechat_openid, wechat_unionid, email, name, picture, provider, created_at, last_login_at)
       VALUES (?, ?, ?, NULL, ?, ?, 'wechat', ?, ?)`
    ).bind(id, openid, unionid, name, picture, now, now).run();
    user = await env.ituweb_users.prepare(
      "SELECT id, email, name, picture, provider, created_at FROM users WHERE id = ?"
    ).bind(id).first();
  }

  const token = newToken();
  const hash = await hashToken(token);
  const expiresAt = Date.now() + SESSION_DAYS * 24 * 60 * 60 * 1000;
  await env.ituweb_users.prepare(
    "INSERT INTO sessions (token_hash, user_id, expires_at, created_at) VALUES (?, ?, ?, ?)"
  ).bind(hash, user.id, expiresAt, now).run();

  const headers = new Headers();
  headers.set("Location", "/account");
  headers.append("Set-Cookie", cookieHeader(token));
  headers.append("Set-Cookie", clearState);
  return new Response(null, { status: 302, headers: headers });
}
