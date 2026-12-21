import { json, readJson, requireAdmin } from "../_lib.js";
const STATUSES = new Set(["pending", "confirmed", "shipped", "delivered", "cancelled"]);

export async function onRequestGet(context) {
  const auth = await requireAdmin(context);
  if (!auth.ok) return auth.response;
  const { results = [] } = await context.env.DB.prepare(
    "SELECT id, customer_name AS customerName, mobile, address, postal_code AS postalCode, note, total, status, created_at AS createdAt FROM orders ORDER BY created_at DESC LIMIT 100"
  ).all();
  const items = await context.env.DB.prepare(
    "SELECT order_id AS orderId, product_name AS productName, price, quantity, color, size FROM order_items ORDER BY id"
  ).all();
  const grouped = new Map();
  for (const item of items.results || []) {
    const list = grouped.get(item.orderId) || [];
    list.push(item);
    grouped.set(item.orderId, list);
  }
  return json({ orders: results.map(order => ({ ...order, items: grouped.get(order.id) || [] })) });
}

export async function onRequestPatch(context) {
  const auth = await requireAdmin(context);
  if (!auth.ok) return auth.response;
  let body;
  try { body = await readJson(context.request, 4096); } catch { return json({ error: "فرمت درخواست معتبر نیست." }, 400); }
  if (!body.id || !STATUSES.has(body.status)) return json({ error: "وضعیت سفارش معتبر نیست." }, 400);
  const result = await context.env.DB.prepare("UPDATE orders SET status=? WHERE id=?")
    .bind(body.status, String(body.id).slice(0, 40)).run();
  if (!result.meta?.changes) return json({ error: "سفارش پیدا نشد." }, 404);
  return json({ ok: true });
}
