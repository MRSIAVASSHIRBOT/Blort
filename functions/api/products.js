import { json } from "./_lib.js";

export async function onRequestGet({ env }) {
  try {
    const { results = [] } = await env.DB.prepare(
      "SELECT id, name, description, price, image_url AS imageUrl FROM products WHERE active = 1 ORDER BY created_at DESC"
    ).all();
    const ids = results.map(row => row.id);
    let variants = [];
    if (ids.length) {
      const placeholders = ids.map(() => "?").join(",");
      const result = await env.DB.prepare(
        `SELECT id, product_id AS productId, color, size, stock FROM product_variants WHERE product_id IN (${placeholders}) ORDER BY color, size`
      ).bind(...ids).all();
      variants = result.results || [];
    }
    const byProduct = new Map();
    for (const variant of variants) {
      const list = byProduct.get(variant.productId) || [];
      list.push(variant);
      byProduct.set(variant.productId, list);
    }
    return json({ products: results.map(product => ({ ...product, variants: byProduct.get(product.id) || [] })) });
  } catch (error) {
    console.error("public_catalog_failed", error instanceof Error ? error.message : "unknown");
    return json({ error: "دریافت محصولات فعلاً ممکن نیست." }, 500);
  }
}
