import { json, clientId } from "../../_lib/auth.js";

export async function onRequestGet({ env }) {
  return json({ googleClientId: clientId(env) });
}
