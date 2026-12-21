import { json, readJson, validateCustomer, cleanText } from "./_lib.js";

export async function onRequestPost(context) {
  const { env } = context;
  let body;
  try { body = await readJson(context.request, 32768); }
  catch { return json({ error: "درخواست معتبر نیست یا بیش از اندازه بزرگ است." }, 400); }
  const customer = validateCustomer(body.customer);
  if (!customer.ok) return json({ error: "اطلاعات گیرنده را بررسی کنید.", errors: customer.errors }, 400);
  if (!Array.isArray(body.items) || !body.items.length || body.items.length > 20) {
    return json({ error: "سبد خرید خالی یا نامعتبر است." }, 400);
  }

  const requested = body.items.map(item => ({
    variantId: Number(item.variantId),
    quantity: Number(item.quantity)
  }));
  if (requested.some(item => !Number.isSafeInteger(item.variantId) || item.variantId < 1 ||
      !Number.isSafeInteger(item.quantity) || item.quantity < 1 || item.quantity > 5)) {
    return json({ error: "تعداد یا گزینه انتخاب‌شده معتبر نیست." }, 400);
  }
  const merged = new Map();
  for (const item of requested) merged.set(item.variantId, (merged.get(item.variantId) || 0) + item.quantity);
  if ([...merged.values()].some(quantity => quantity > 5)) return json({ error: "حداکثر تعداد هر گزینه ۵ عدد است." }, 400);

  const lines = [];
  let total = 0;
  for (const [variantId, quantity] of merged) {
    const row = await env.DB.prepare(
      "SELECT v.id, v.color, v.size, v.stock, p.id AS productId, p.name, p.price FROM product_variants v JOIN products p ON p.id=v.product_id WHERE v.id=? AND p.active=1"
    ).bind(variantId).first();
    if (!row) return json({ error: "یکی از گزینه‌های سبد خرید دیگر در دسترس نیست." }, 409);
    if (row.stock < quantity) return json({ error: `موجودی ${row.name} برای گزینه انتخابی کافی نیست.` }, 409);
    total += row.price * quantity;
    if (!Number.isSafeInteger(total) || total > 2000000000) return json({ error: "مبلغ سفارش معتبر نیست." }, 400);
    lines.push({ ...row, quantity });
  }

  const orderId = crypto.randomUUID();
  const db = env.DB;
  const statements = [
    db.prepare("INSERT INTO orders (id, customer_name, mobile, address, postal_code, note, total, status) VALUES (?, ?, ?, ?, ?, ?, ?, 'pending')")
      .bind(orderId, customer.value.firstName + " " + customer.value.lastName, customer.value.mobile, customer.value.address, customer.value.postalCode, customer.value.note, total),
    ...lines.map(line => db.prepare("INSERT INTO order_items (order_id, product_id, product_name, price, quantity, color, size) VALUES (?, ?, ?, ?, ?, ?, ?)")
      .bind(orderId, line.productId, line.name, line.price, line.quantity, line.color, line.size)),
    ...lines.map(line => db.prepare("UPDATE product_variants SET stock=stock-? WHERE id=? AND stock>=?")
      .bind(line.quantity, line.id, line.quantity))
  ];
  try {
    await db.batch(statements);
  } catch (error) {
    console.error("order_transaction_failed", error instanceof Error ? error.message : "unknown");
    return json({ error: "ثبت سفارش انجام نشد؛ موجودی را دوباره بررسی کنید." }, 409);
  }

  let telegram = "not_configured";
  if (env.TELEGRAM_BOT_TOKEN && env.TELEGRAM_CHAT_ID) {
    const linesText = lines.map(x => `• ${x.name} / ${x.color} / ${x.size} × ${x.quantity} — ${formatMoney(x.price * x.quantity)} تومان`).join("\n");
    const text = [
      "🛍 سفارش جدید BlueWear",
      `کد سفارش: ${orderId}`,
      `نام: ${customer.value.firstName} ${customer.value.lastName}`,
      `موبایل: ${customer.value.mobile}`,
      `آدرس: ${customer.value.address}`,
      `کد پستی: ${customer.value.postalCode}`,
      "اقلام:",
      linesText,
      `جمع: ${formatMoney(total)} تومان`,
      customer.value.note ? `یادداشت: ${customer.value.note}` : ""
    ].filter(Boolean).join("\n");
    try {
      const response = await fetch(`https://api.telegram.org/bot${env.TELEGRAM_BOT_TOKEN}/sendMessage`, {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ chat_id: env.TELEGRAM_CHAT_ID, text, disable_web_page_preview: true })
      });
      const result = await response.json();
      telegram = response.ok && result.ok ? "sent" : "failed";
    } catch { telegram = "failed"; }
  }

  return json({
    ok: true,
    orderId,
    total,
    telegram,
    message: telegram === "sent"
      ? "سفارش ثبت شد و برای فروشگاه ارسال شد."
      : "سفارش در سامانه ثبت شد؛ اعلان تلگرام هنوز به‌درستی پیکربندی نشده است."
  }, 201);
}

function formatMoney(value) {
  return new Intl.NumberFormat("fa-IR").format(value);
}
