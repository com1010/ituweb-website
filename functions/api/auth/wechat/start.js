import { json, wechatConfigured, WX_STATE_COOKIE } from "../../../_lib/auth.js";

/* Step 1: begin WeChat QR sign-in. Sets a CSRF state cookie and returns the
   WeChat OAuth URL for the browser to navigate to. */
export async function onRequestGet({ env, request }) {
  if (!wechatConfigured(env)) {
    return json({ error: "WeChat sign-in is not configured yet. Please use email or Google." }, 503);
  }

  const state = crypto.randomUUID().replace(/-/g, "");
  const origin = new URL(request.url).origin;
  const redirectUri = origin + "/api/auth/wechat/callback";

  const params = new URLSearchParams({
    appid: env.WECHAT_APP_ID,
    redirect_uri: redirectUri,
    response_type: "code",
    scope: "snsapi_login",
    state: state,
  });
  const authUrl = "https://open.weixin.qq.com/connect/qrconnect?" + params.toString() + "#wechat_redirect";

  const cookie = WX_STATE_COOKIE + "=" + state +
    "; Path=/; HttpOnly; Secure; SameSite=Lax; Max-Age=600";

  return json({ url: authUrl }, 200, { "Set-Cookie": cookie });
}
