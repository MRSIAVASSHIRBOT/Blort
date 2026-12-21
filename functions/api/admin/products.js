import { json, readJson, normalizeProductInput, requireAdmin } from "../_lib.js";

export async function onRequestGet(context) {
  const auth = await requireAdmin(context);
  if (!auth.ok) return auth.response;
  const { results = [] } = await context.env.DB.prepare(
    "SELECT id, name, description, price, image_url AS imageUrl, active FROM products ORDER BY created_at DESC"
  ).all();
  const variants = await context.env.DB.prepare(
    "SELECT id, product_id AS productId, color, size, stock FROM product_variants ORDER BY id"
  ).all();
  const grouped = new Map();
  for (const v of variants.results || []) {
    const list = grouped.get(v.productId) || [];
    list.push(v);
    grouped.set(v.productId, list);
  }
  return json({ products: results.map(p => ({ ...p, active: Boolean(p.active), variants: grouped.get(p.id) || [] })) });
}

export async function onRequestPost(context) {
  const auth = await requireAdmin(context);
  if (!auth.ok) return auth.response;
  let body;
  try { body = await readJson(context.request); } catch { return json({ error: "فرمت درخواست معتبر نیست." }, 400); }
  const normalized = normalizeProductInput(body);
  if (!normalized.ok) return json({ error: "اطلاعات محصول معتبر نیست.", errors: normalized.errors }, 400);
  const p = normalized.value;
  const created = await context.env.DB.prepare(
    "INSERT INTO products (name, description, price, image_url, active) VALUES (?, ?, ?, ?, ?) RETURNING id"
  ).bind(p.name, p.description, p.price, p.imageUrl, p.active ? 1 : 0).first();
  const statements = p.variants.map(v => context.env.DB.prepare(
    "INSERT INTO product_variants (product_id, color, size, stock) VALUES (?, ?, ?, ?)"
  ).bind(created.id, v.color, v.size, v.stock));
  if (statements.length) await context.env.DB.batch(statements);
  return json({ ok: true, id: created.id }, 201);
}

export async function onRequestPatch(context) {
  const auth = await requireAdmin(context);
  if (!auth.ok) return auth.response;
  let body;
  try { body = await readJson(context.request); } catch { return json({ error: "فرمت درخواست معتبر نیست." }, 400); }
  const id = Number(body.id);
  const normalized = normalizeProductInput(body);
  if (!Number.isSafeInteger(id) || id < 1 || !normalized.ok) return json({ error: "اطلاعات محصول معتبر نیست.", errors: normalized.errors }, 400);
  const p = normalized.value;
  const db = context.env.DB;
  const statements = [
    db.prepare("UPDATE products SET name=?, description=?, price=?, image_url=?, active=?, updated_at=CURRENT_TIMESTAMP WHERE id=?")
      .bind(p.name, p.description, p.price, p.imageUrl, p.active ? 1 : 0, id),
    db.prepare("DELETE FROM product_variants WHERE product_id=?").bind(id),
    ...p.variants.map(v => db.prepare("INSERT INTO product_variants (product_id, color, size, stock) VALUES (?, ?, ?, ?)")
      .bind(id, v.color, v.size, v.stock))
  ];
  await db.batch(statements);
  return json({ ok: true });
}

export async function onRequestDelete(context) {
  const auth = await requireAdmin(context);
  if (!auth.ok) return auth.response;
  const id = Number(new URL(context.request.url).searchParams.get("id"));
  if (!Number.isSafeInteger(id) || id < 1) return json({ error: "شناسه محصول معتبر نیست." }, 400);
  await context.env.DB.prepare("UPDATE products SET active=0, updated_at=CURRENT_TIMESTAMP WHERE id=?").bind(id).run();
  return json({ ok: true });
}
