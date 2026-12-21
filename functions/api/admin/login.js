import { createAdminSession, json, readJson, adminCookie, clearAdminCookie } from "../_lib.js";

export async function onRequestPost(context) {
  const { env } = context;
  if (!env.ADMIN_PASSWORD || !env.SESSION_SECRET) {
    return json({ error: "مدیر باید ابتدا Secretهای لازم را در Cloudflare تنظیم کند." }, 503);
  }
  let body;
  try { body = await readJson(context.request, 4096); }
  catch { return json({ error: "فرمت درخواست معتبر نیست." }, 400); }
  const username = String(body.username || "");
  const password = String(body.password || "");
  const expectedUser = env.ADMIN_USERNAME || "admin";
  const digest = async value => new Uint8Array(await crypto.subtle.digest("SHA-256", new TextEncoder().encode(value)));
  const [a, b] = await Promise.all([digest(username + ":" + password), digest(expectedUser + ":" + env.ADMIN_PASSWORD)]);
  const valid = crypto.subtle.timingSafeEqual(a, b);
  if (!valid) return json({ error: "نام کاربری یا رمز عبور نادرست است." }, 401);
  const token = await createAdminSession(env.SESSION_SECRET);
  return json({ ok: true }, 200, { "set-cookie": adminCookie(token) });
}

export async function onRequestDelete() {
  return json({ ok: true }, 200, { "set-cookie": clearAdminCookie });
}
