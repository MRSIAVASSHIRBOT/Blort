import { json } from "./_lib.js";
export async function onRequestGet({ env }) {
  try {
    await env.DB.prepare("SELECT 1 AS ok").first();
    return json({ ok: true, service: "bluewear" });
  } catch {
    return json({ ok: false, service: "bluewear" }, 503);
  }
}
