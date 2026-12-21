const encoder = new TextEncoder();

export function cleanText(value, max = 500) {
  return String(value ?? "").replace(/[\u0000-\u001F\u007F]/g, "").trim().slice(0, max);
}
export function isValidIranianMobile(value) {
  return /^09\d{9}$/.test(String(value ?? "").replace(/[\s-]/g, ""));
}
export function isValidIranianPostalCode(value) {
  return /^\d{10}$/.test(String(value ?? "").replace(/\s/g, ""));
}
export function validateCustomer(input = {}) {
  const value = {
    firstName: cleanText(input.firstName, 60),
    lastName: cleanText(input.lastName, 80),
    mobile: cleanText(input.mobile, 20).replace(/[\s-]/g, ""),
    address: cleanText(input.address, 700),
    postalCode: cleanText(input.postalCode, 20).replace(/\s/g, ""),
    note: cleanText(input.note, 500),
    consent: input.consent === true
  };
  const errors = {};
  if (value.firstName.length < 2) errors.firstName = "نام را وارد کنید.";
  if (value.lastName.length < 2) errors.lastName = "نام خانوادگی را وارد کنید.";
  if (!isValidIranianMobile(value.mobile)) errors.mobile = "شماره موبایل باید با 09 شروع شود و ۱۱ رقم باشد.";
  if (value.address.length < 12) errors.address = "آدرس کامل‌تری وارد کنید.";
  if (!isValidIranianPostalCode(value.postalCode)) errors.postalCode = "کد پستی باید ۱۰ رقم باشد.";
  if (!value.consent) errors.consent = "رضایت برای پردازش اطلاعات سفارش الزامی است.";
  return Object.keys(errors).length ? { ok: false, errors } : { ok: true, value };
}
export function normalizeProductInput(input = {}) {
  const name = cleanText(input.name, 100);
  const description = cleanText(input.description, 1000);
  const price = Number(input.price);
  const imageUrl = cleanText(input.imageUrl, 1200);
  const active = input.active !== false;
  const variants = Array.isArray(input.variants) ? input.variants.slice(0, 100).map(v => ({
    color: cleanText(v?.color, 40),
    size: cleanText(v?.size, 20),
    stock: Number(v?.stock)
  })) : [];
  const errors = {};
  if (name.length < 2) errors.name = "نام محصول الزامی است.";
  if (!Number.isSafeInteger(price) || price < 0 || price > 1000000000) errors.price = "قیمت معتبر نیست.";
  let parsedUrl;
  try { parsedUrl = new URL(imageUrl); } catch {}
  if (!parsedUrl || parsedUrl.protocol !== "https:") errors.imageUrl = "نشانی تصویر باید HTTPS باشد.";
  if (!variants.length || variants.some(v => !v.color || !v.size || !Number.isSafeInteger(v.stock) || v.stock < 0 || v.stock > 100000)) {
    errors.variants = "حداقل یک ترکیب رنگ و سایز با موجودی معتبر لازم است.";
  }
  if (Object.keys(errors).length) return { ok: false, errors };
  return { ok: true, value: { name, description, price, imageUrl, active, variants } };
}
export function json(data, status = 200, headers = {}) {
  return new Response(JSON.stringify(data), {
    status,
    headers: { "content-type": "application/json; charset=utf-8", "cache-control": "no-store", ...headers }
  });
}
export async function readJson(request, maxBytes = 65536) {
  const length = Number(request.headers.get("content-length") || 0);
  if (length > maxBytes) throw new Error("درخواست بیش از اندازه بزرگ است.");
  const text = await request.text();
  if (new TextEncoder().encode(text).length > maxBytes) throw new Error("درخواست بیش از اندازه بزرگ است.");
  return JSON.parse(text || "{}");
}
function toBase64Url(bytes) {
  let binary = "";
  for (const byte of bytes) binary += String.fromCharCode(byte);
  return btoa(binary).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/g, "");
}
function fromBase64Url(value) {
  const padded = value.replace(/-/g, "+").replace(/_/g, "/") + "=".repeat((4 - value.length % 4) % 4);
  return Uint8Array.from(atob(padded), c => c.charCodeAt(0));
}
async function hmacKey(secret) {
  return crypto.subtle.importKey("raw", encoder.encode(secret), { name: "HMAC", hash: "SHA-256" }, false, ["sign", "verify"]);
}
export async function createAdminSession(secret, now = Date.now()) {
  const payload = toBase64Url(encoder.encode(JSON.stringify({ role: "admin", exp: now + 8 * 60 * 60 * 1000 })));
  const signature = await crypto.subtle.sign("HMAC", await hmacKey(secret), encoder.encode(payload));
  return payload + "." + toBase64Url(new Uint8Array(signature));
}
export async function verifyAdminSession(token, secret, now = Date.now()) {
  if (!token || !secret || token.length > 2000) return false;
  const parts = token.split(".");
  if (parts.length !== 2) return false;
  try {
    const ok = await crypto.subtle.verify("HMAC", await hmacKey(secret), fromBase64Url(parts[1]), encoder.encode(parts[0]));
    if (!ok) return false;
    const payload = JSON.parse(new TextDecoder().decode(fromBase64Url(parts[0])));
    return payload.role === "admin" && Number(payload.exp) > now;
  } catch { return false; }
}
export async function requireAdmin(context) {
  const { ADMIN_PASSWORD, SESSION_SECRET } = context.env;
  if (!ADMIN_PASSWORD || !SESSION_SECRET) {
    return { ok: false, response: json({ error: "پنل مدیریت هنوز پیکربندی نشده است." }, 503) };
  }
  const cookie = context.request.headers.get("Cookie") || "";
  const token = cookie.split(";").map(v => v.trim()).find(v => v.startsWith("__Host-bluewear_admin="))?.slice("__Host-bluewear_admin=".length);
  if (!(await verifyAdminSession(token, SESSION_SECRET))) {
    return { ok: false, response: json({ error: "برای ادامه وارد پنل مدیریت شوید." }, 401) };
  }
  return { ok: true };
}
export const adminCookie = token => `__Host-bluewear_admin=${token}; Path=/; HttpOnly; Secure; SameSite=Strict; Max-Age=28800`;
export const clearAdminCookie = "__Host-bluewear_admin=; Path=/; HttpOnly; Secure; SameSite=Strict; Max-Age=0";
