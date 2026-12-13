import { json, clientId, wechatConfigured } from "../../_lib/auth.js";

export async function onRequestGet({ env }) {
  return json({
    googleClientId: clientId(env),
    wechatEnabled: wechatConfigured(env),
    emailEnabled: true,
  });
}
