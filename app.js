const $ = selector => document.querySelector(selector);
const money = value => new Intl.NumberFormat("fa-IR").format(Number(value) || 0) + " تومان";
const digits = value => String(value ?? "").replace(/[۰-۹]/g, d => "۰۱۲۳۴۵۶۷۸۹".indexOf(d));
const escapeHtml = value => String(value ?? "").replace(/[&<>"']/g, char => ({ "&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;" }[char]));
const state = { products: [], cart: loadCart(), selected: null, adminProducts: [], orders: [], editingProductId: null };

function loadCart() {
  try { const data = JSON.parse(localStorage.getItem("bluewear_cart") || "[]"); return Array.isArray(data) ? data : []; }
  catch { return []; }
}
function saveCart() {
  localStorage.setItem("bluewear_cart", JSON.stringify(state.cart));
  renderCartCount();
}
async function api(url, options = {}) {
  const response = await fetch(url, { credentials: "same-origin", ...options, headers: { ...(options.body ? { "content-type":"application/json" } : {}), ...(options.headers || {}) } });
  const result = await response.json().catch(() => ({}));
  if (!response.ok) throw new Error(result.error || "ارتباط با سرور برقرار نشد.");
  return result;
}
function toast(message) {
  const el = $("#toast"); el.textContent = message; el.classList.add("show");
  window.clearTimeout(toast.timer); toast.timer = window.setTimeout(() => el.classList.remove("show"), 2600);
}
function formatProductPrice(value) { return money(value); }

async function loadProducts() {
  try {
    const data = await api("/api/products");
    state.products = data.products || [];
    renderProducts();
  } catch {
    $("#product-grid").innerHTML = '<div class="empty-state"><strong>فعلاً محصولات بارگذاری نشدند.</strong>لطفاً کمی بعد دوباره تلاش کنید.</div>';
  }
}
function renderProducts() {
  const grid = $("#product-grid");
  if (!state.products.length) {
    grid.innerHTML = '<div class="empty-state"><strong>به‌زودی اینجا می‌بینمت.</strong>هنوز محصولی برای نمایش اضافه نشده است.</div>';
    return;
  }
  grid.innerHTML = state.products.map(product => `
    <article class="product-card">
      <button class="card-image-button" data-product="${product.id}" aria-label="مشاهده ${escapeHtml(product.name)}" style="border:0;padding:0;width:100%;background:none">
        <img class="product-image" src="${escapeHtml(product.imageUrl)}" alt="${escapeHtml(product.name)}" loading="lazy" referrerpolicy="no-referrer">
      </button>
      <div class="product-info"><div><h3>${escapeHtml(product.name)}</h3><p>${escapeHtml(product.description || "پوشاک مردانه بلوبور")}</p></div><span class="price">${formatProductPrice(product.price)}</span></div>
      <button class="card-open" data-product="${product.id}">مشاهده محصول</button>
    </article>`).join("");
}
function openProduct(id) {
  const product = state.products.find(item => item.id === id);
  if (!product) return;
  state.selected = product;
  const colors = [...new Set(product.variants.filter(v => v.stock > 0).map(v => v.color))];
  const sizes = [...new Set(product.variants.filter(v => v.stock > 0).map(v => v.size))];
  $("#product-detail").innerHTML = `
    <div class="product-detail">
      <img src="${escapeHtml(product.imageUrl)}" alt="${escapeHtml(product.name)}">
      <div class="product-detail-copy">
        <p class="eyebrow">BLUEWEAR / PRODUCT</p><h2>${escapeHtml(product.name)}</h2>
        <p class="description">${escapeHtml(product.description || "جزئیات محصول را از فروشگاه بپرسید.")}</p>
        <div class="price">${formatProductPrice(product.price)}</div>
        <label>رنگ<select id="variant-color">${colors.map(c => `<option value="${escapeHtml(c)}">${escapeHtml(c)}</option>`).join("")}</select></label>
        <label>سایز<select id="variant-size"></select></label>
        <p class="muted" id="variant-stock"></p>
        <button class="primary-button full" id="add-to-cart" type="button" ${colors.length ? "" : "disabled"}>افزودن به سبد خرید</button>
      </div>
    </div>`;
  const colorSelect = $("#variant-color"), sizeSelect = $("#variant-size");
  const updateSizes = () => {
    const available = product.variants.filter(v => v.color === colorSelect.value && v.stock > 0);
    sizeSelect.innerHTML = available.map(v => `<option value="${v.id}">${escapeHtml(v.size)}</option>`).join("");
    $("#variant-stock").textContent = available.length ? "موجود" : "این رنگ فعلاً موجود نیست.";
    $("#add-to-cart").disabled = !available.length;
  };
  colorSelect.addEventListener("change", updateSizes);
  updateSizes();
  $("#add-to-cart").addEventListener("click", () => {
    const variant = product.variants.find(v => v.id === Number(sizeSelect.value));
    if (!variant) return;
    const existing = state.cart.find(line => line.variantId === variant.id);
    if (existing) existing.quantity = Math.min(5, existing.quantity + 1);
    else state.cart.push({ variantId: variant.id, productId: product.id, name: product.name, price: product.price, imageUrl: product.imageUrl, color: variant.color, size: variant.size, quantity: 1 });
    saveCart(); $("#product-modal").close(); openCart(); toast("به سبد خرید اضافه شد.");
  });
  $("#product-modal").showModal();
}
function renderCartCount() {
  $("#cart-count").textContent = new Intl.NumberFormat("fa-IR").format(state.cart.reduce((sum, line) => sum + line.quantity, 0));
}
function cartTotal() { return state.cart.reduce((sum, line) => sum + line.price * line.quantity, 0); }
function renderCart() {
  $("#cart-lines").innerHTML = state.cart.length ? state.cart.map(line => `
    <div class="cart-item">
      <img src="${escapeHtml(line.imageUrl)}" alt="">
      <div><h3>${escapeHtml(line.name)}</h3><p>${escapeHtml(line.color)} / ${escapeHtml(line.size)} · ${line.quantity} عدد</p><strong>${money(line.price * line.quantity)}</strong></div>
      <button type="button" data-remove="${line.variantId}">حذف</button>
    </div>`).join("") : '<div class="empty-state">سبد خریدت هنوز خالی است.</div>';
  $("#cart-total").textContent = money(cartTotal());
  $("#checkout-open").disabled = !state.cart.length;
  $("#cart-lines").querySelectorAll("[data-remove]").forEach(button => button.addEventListener("click", () => {
    state.cart = state.cart.filter(line => line.variantId !== Number(button.dataset.remove)); saveCart(); renderCart();
  }));
}
function openCart() {
  renderCart(); $("#scrim").hidden = false; $("#cart-panel").classList.add("open"); $("#cart-panel").setAttribute("aria-hidden","false");
}
function closeCart() {
  $("#cart-panel").classList.remove("open"); $("#cart-panel").setAttribute("aria-hidden","true"); $("#scrim").hidden = true;
}
function renderCheckoutSummary() {
  $("#checkout-summary").innerHTML = state.cart.map(line => `<p><span>${escapeHtml(line.name)} · ${escapeHtml(line.color)} / ${escapeHtml(line.size)} × ${line.quantity}</span><strong>${money(line.price * line.quantity)}</strong></p>`).join("") + `<p><strong>جمع کل</strong><strong>${money(cartTotal())}</strong></p>`;
}
async function submitOrder(event) {
  event.preventDefault();
  const form = event.currentTarget, values = Object.fromEntries(new FormData(form));
  if (!values.consent) { $("#checkout-error").textContent = "برای ثبت سفارش، رضایت به پردازش اطلاعات لازم است."; return; }
  values.mobile = digits(values.mobile); values.postalCode = digits(values.postalCode);
  const button = $("#submit-order"); button.disabled = true; button.textContent = "در حال ثبت…";
  $("#checkout-error").textContent = "";
  try {
    const result = await api("/api/orders", { method:"POST", body:JSON.stringify({
      customer: { firstName:values.firstName,lastName:values.lastName,mobile:values.mobile,address:values.address,postalCode:values.postalCode,note:values.note || "",consent:values.consent === "on" },
      items:state.cart.map(line => ({ variantId:line.variantId,quantity:line.quantity }))
    })});
    state.cart = []; saveCart(); form.reset(); $("#checkout-modal").close(); closeCart();
    alert(`کد سفارش: ${result.orderId}\n${result.message}`);
    await loadProducts();
  } catch (error) {
    $("#checkout-error").textContent = error.message;
  } finally { button.disabled = false; button.textContent = "ثبت درخواست سفارش"; }
}

async function adminLogin(event) {
  event.preventDefault();
  const form = event.currentTarget, data = Object.fromEntries(new FormData(form));
  const error = $("#admin-login-error");
  error.textContent = "";
  try {
    await api("/api/admin/login", { method:"POST", body:JSON.stringify(data) });
    await renderAdmin();
  } catch (e) { error.textContent = e.message; }
}
async function renderAdmin(tab = "products") {
  const host = $("#admin-content");
  try {
    const [products, orders] = await Promise.all([api("/api/admin/products"), api("/api/admin/orders")]);
    state.adminProducts = products.products || []; state.orders = orders.orders || [];
    host.innerHTML = `
      <div class="admin-tabs"><button data-tab="products" class="${tab==="products"?"active":""}">محصولات</button><button data-tab="orders" class="${tab==="orders"?"active":""}">سفارش‌ها</button><button id="admin-logout">خروج</button></div>
      <section id="admin-tab-content"></section>`;
    host.querySelectorAll("[data-tab]").forEach(button => button.addEventListener("click", () => renderAdmin(button.dataset.tab)));
    $("#admin-logout").addEventListener("click", async () => { await api("/api/admin/login",{method:"DELETE"}); host.innerHTML = '<p class="muted">از پنل خارج شدید. برای ورود دوباره پنجره را باز کنید.</p>'; });
    if (tab === "orders") renderAdminOrders(); else renderAdminProducts();
  } catch (error) {
    host.innerHTML = `<form id="admin-login-form"><p class="form-error">${escapeHtml(error.message)}</p><label>نام کاربری<input name="username" value="admin" required></label><label>رمز عبور<input name="password" type="password" required></label><button class="primary-button full">ورود</button></form>`;
    $("#admin-login-form").addEventListener("submit", adminLogin);
  }
}
function renderAdminProducts() {
  const host = $("#admin-tab-content");
  host.innerHTML = `
    <form id="product-form">
      <h3>${state.editingProductId ? "ویرایش محصول" : "افزودن محصول"}</h3>
      <label>نام محصول<input name="name" required value="${escapeHtml(state.adminProducts.find(p => p.id === state.editingProductId)?.name || "")}"></label>
      <label>توضیحات<textarea name="description" rows="2">${escapeHtml(state.adminProducts.find(p => p.id === state.editingProductId)?.description || "")}</textarea></label>
      <label>قیمت به تومان<input name="price" inputmode="numeric" required value="${state.adminProducts.find(p => p.id === state.editingProductId)?.price || ""}"></label>
      <label>نشانی تصویر (URL)<input name="imageUrl" type="url" required value="${escapeHtml(state.adminProducts.find(p => p.id === state.editingProductId)?.imageUrl || "")}"></label>
      <label>تنوع‌ها؛ هر خط به‌شکل رنگ|سایز|موجودی<textarea name="variants" rows="3" placeholder="مشکی|L|4">${(state.adminProducts.find(p => p.id === state.editingProductId)?.variants || []).map(v => `${v.color}|${v.size}|${v.stock}`).join("\n")}</textarea></label>
      <button class="primary-button full">${state.editingProductId ? "ذخیره تغییرات" : "ذخیره محصول"}</button><button type="button" class="quiet-button full" id="cancel-edit">پاک‌کردن فرم</button>
    </form>
    <div class="admin-list">${state.adminProducts.map(p => `<div class="admin-row"><span>${escapeHtml(p.name)} · ${money(p.price)} · ${p.active?"فعال":"غیرفعال"}</span><span><button data-edit="${p.id}">ویرایش</button> <button data-deactivate="${p.id}">غیرفعال‌سازی</button></span></div>`).join("") || '<p class="muted">هنوز محصولی ثبت نشده است.</p>'}</div>`;
  $("#product-form").addEventListener("submit", async event => {
    event.preventDefault();
    const data = Object.fromEntries(new FormData(event.currentTarget));
    data.price = Number(digits(data.price));
    data.variants = data.variants.split("\n").map(row => { const [color,size,stock] = row.split("|"); return { color,size,stock:Number(digits(stock)) }; });
    try { if (state.editingProductId) data.id = state.editingProductId; await api("/api/admin/products",{method:state.editingProductId?"PATCH":"POST",body:JSON.stringify(data)}); state.editingProductId = null; toast("محصول ذخیره شد."); await renderAdmin("products"); await loadProducts(); }
    catch (e) { toast(e.message); }
  });
  $("#cancel-edit").addEventListener("click", () => { state.editingProductId = null; renderAdminProducts(); });
  host.querySelectorAll("[data-edit]").forEach(button => button.addEventListener("click", () => { state.editingProductId = Number(button.dataset.edit); renderAdminProducts(); }));
  host.querySelectorAll("[data-deactivate]").forEach(button => button.addEventListener("click", async () => {
    try { await api("/api/admin/products?id="+button.dataset.deactivate,{method:"DELETE"}); await renderAdmin("products"); await loadProducts(); }
    catch(e){toast(e.message);}
  }));
}
function renderAdminOrders() {
  const host = $("#admin-tab-content");
  host.innerHTML = state.orders.map(order => `
    <article class="admin-row" style="display:block">
      <strong>${escapeHtml(order.customerName)} · ${money(order.total)}</strong><p class="muted">${escapeHtml(order.mobile)} · ${escapeHtml(order.address)}</p>
      <p class="muted">${escapeHtml(order.items.map(i => i.productName+" "+i.color+"/"+i.size+" × "+i.quantity).join("، "))}</p>
      <select data-status="${escapeHtml(order.id)}">
        ${[["pending","در انتظار"],["confirmed","تأیید شده"],["shipped","ارسال شده"],["delivered","تحویل شده"],["cancelled","لغو شده"]].map(([value,label])=>`<option value="${value}" ${order.status===value?"selected":""}>${label}</option>`).join("")}
      </select>
    </article>`).join("") || '<p class="muted">سفارشی وجود ندارد.</p>';
  host.querySelectorAll("[data-status]").forEach(select => select.addEventListener("change", async () => {
    try { await api("/api/admin/orders",{method:"PATCH",body:JSON.stringify({id:select.dataset.status,status:select.value})}); toast("وضعیت سفارش به‌روزرسانی شد."); }
    catch(e){toast(e.message);}
  }));
}

$("#product-grid").addEventListener("click", event => { const button = event.target.closest("[data-product]"); if (button) openProduct(Number(button.dataset.product)); });
$("#cart-open").addEventListener("click", openCart);
$("#scrim").addEventListener("click", closeCart);
document.querySelectorAll('[data-close="cart"]').forEach(button => button.addEventListener("click", closeCart));
$("#continue-shopping").addEventListener("click", closeCart);
$("#checkout-open").addEventListener("click", () => { closeCart(); renderCheckoutSummary(); $("#checkout-modal").showModal(); });
$("#checkout-form").addEventListener("submit", submitOrder);
$("#admin-open").addEventListener("click", () => $("#admin-modal").showModal());
$("#admin-login-form").addEventListener("submit", adminLogin);
renderCartCount(); loadProducts();
