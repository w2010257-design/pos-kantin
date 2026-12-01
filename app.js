'use strict';

const el = (id) => document.getElementById(id);

const state = {
  user: null,
  products: [],
  cart: new Map(),
  category: 'Semua',
  query: '',
  sales: [],
  view: 'kasir',
  busy: false,
};

const rupiah = (value) => 'Rp' + new Intl.NumberFormat('id-ID').format(Math.round(Number(value) || 0));

const esc = (value) =>
  String(value ?? '').replace(/[&<>"']/g, (char) => ({
    '&': '&amp;',
    '<': '&lt;',
    '>': '&gt;',
    '"': '&quot;',
    "'": '&#39;',
  }[char]));

const timeFmt = new Intl.DateTimeFormat('id-ID', { hour: '2-digit', minute: '2-digit', timeZone: 'Asia/Jakarta' });
const dateTimeFmt = new Intl.DateTimeFormat('id-ID', {
  day: '2-digit',
  month: 'short',
  year: 'numeric',
  hour: '2-digit',
  minute: '2-digit',
  timeZone: 'Asia/Jakarta',
});
const dateFmt = new Intl.DateTimeFormat('id-ID', {
  weekday: 'long',
  day: 'numeric',
  month: 'long',
  year: 'numeric',
  timeZone: 'Asia/Jakarta',
});

let toastTimer = null;

function toast(text, type = 'info') {
  const node = el('toast');
  node.textContent = text;
  node.dataset.type = type;
  node.hidden = false;
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => { node.hidden = true; }, 2800);
}

async function api(url, options = {}) {
  return window.LocalPOS.request(url, options);
}

function productById(id) {
  return state.products.find((product) => product.id === id);
}

function cartLines() {
  return [...state.cart.entries()]
    .map(([id, qty]) => {
      const product = productById(id);
      return product ? { ...product, qty } : null;
    })
    .filter(Boolean);
}

function computeTotals() {
  const subtotal = cartLines().reduce((sum, line) => sum + line.price * line.qty, 0);
  const rawDiscount = Math.floor(Number(el('discount-input').value) || 0);
  const discount = Math.min(Math.max(rawDiscount, 0), subtotal);
  const total = subtotal - discount;
  const cash = Math.max(0, Math.floor(Number(el('cash-input').value) || 0));
  return { subtotal, discount, total, cash, change: cash - total };
}

/* ---------- Render katalog ---------- */

function renderCategories() {
  const categories = ['Semua', ...new Set(state.products.map((product) => product.category))];
  el('category-chips').innerHTML = categories
    .map((category) => `<button type="button" class="chip${category === state.category ? ' is-active' : ''}" data-category="${esc(category)}">${esc(category)}</button>`)
    .join('');
}

function renderProducts() {
  const query = state.query.trim().toLowerCase();
  const filtered = state.products.filter((product) => {
    const matchCategory = state.category === 'Semua' || product.category === state.category;
    const matchQuery = !query || `${product.name} ${product.category} ${product.note || ''}`.toLowerCase().includes(query);
    return matchCategory && matchQuery;
  });

  el('product-grid').innerHTML = filtered
    .map((product) => `
      <button type="button" class="product-card" data-product="${esc(product.id)}">
        <span class="product-emoji" aria-hidden="true">${esc(product.emoji)}</span>
        <span class="product-name">${esc(product.name)}</span>
        <span class="product-note">${esc(product.note || product.category)}</span>
        <span class="product-foot">
          <span class="product-price">${rupiah(product.price)}</span>
          <span class="add-badge" aria-hidden="true">+</span>
        </span>
      </button>
    `)
    .join('');

  el('product-empty').hidden = filtered.length > 0;
}

/* ---------- Render keranjang ---------- */

function renderCart() {
  const lines = cartLines();
  const list = el('cart-list');

  if (lines.length === 0) {
    list.innerHTML = `
      <div class="cart-empty">
        <span class="cart-empty-icon" aria-hidden="true">🧺</span>
        <strong>Belum ada pesanan</strong>
        <span>Klik menu di sebelah kiri untuk mulai mencatat pesanan pelanggan.</span>
      </div>
    `;
  } else {
    list.innerHTML = lines
      .map((line) => `
        <div class="cart-item">
          <span class="cart-emoji" aria-hidden="true">${esc(line.emoji)}</span>
          <div class="cart-info">
            <strong>${esc(line.name)}</strong>
            <span>${rupiah(line.price)} × ${line.qty} = ${rupiah(line.price * line.qty)}</span>
          </div>
          <div class="cart-controls">
            <button type="button" class="qty-btn" data-cart-action="dec" data-id="${esc(line.id)}" aria-label="Kurangi ${esc(line.name)}">−</button>
            <span class="qty-value">${line.qty}</span>
            <button type="button" class="qty-btn" data-cart-action="inc" data-id="${esc(line.id)}" aria-label="Tambah ${esc(line.name)}">+</button>
            <button type="button" class="remove-btn" data-cart-action="remove" data-id="${esc(line.id)}" aria-label="Hapus ${esc(line.name)}">
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round"><path d="M6 6l12 12M18 6 6 18"/></svg>
            </button>
          </div>
        </div>
      `)
      .join('');
  }

  const itemCount = lines.reduce((sum, line) => sum + line.qty, 0);
  el('cart-count').textContent = `${itemCount} item`;

  const { subtotal, total, cash, change } = computeTotals();
  el('cart-subtotal').textContent = rupiah(subtotal);
  el('cart-total').textContent = rupiah(total);
  el('cart-change').textContent = rupiah(Math.max(0, change));

  const changeRow = el('cart-change').parentElement;
  const isShort = cash > 0 && cash < total;
  changeRow.classList.toggle('short', isShort || (cash === 0 && total > 0 && lines.length > 0));

  el('pay-btn').disabled = state.busy || lines.length === 0 || cash < total;
}

/* ---------- Data ---------- */

async function loadProducts() {
  const data = await api('/api/products');
  state.products = data.products;
}

async function loadSummary() {
  const data = await api('/api/summary');
  el('stat-count').textContent = String(data.today.count);
  el('stat-revenue').textContent = rupiah(data.today.revenue);
  el('stat-items').textContent = String(data.today.items);
}

async function loadSales() {
  const data = await api('/api/sales');
  state.sales = data.sales;
  renderHistory();
}

function renderHistory() {
  const body = el('history-body');
  if (state.sales.length === 0) {
    body.innerHTML = '';
    el('history-empty').hidden = false;
    return;
  }
  el('history-empty').hidden = true;
  body.innerHTML = state.sales
    .map((sale) => {
      const itemCount = sale.items.reduce((sum, item) => sum + item.qty, 0);
      return `
        <tr>
          <td><span class="receipt-code">${esc(sale.receiptNo)}</span></td>
          <td>${dateTimeFmt.format(new Date(sale.createdAt))}</td>
          <td>${esc(sale.cashier.name)}</td>
          <td class="numeric">${itemCount}</td>
          <td class="numeric"><strong>${rupiah(sale.total)}</strong></td>
          <td class="numeric"><button type="button" class="view-btn" data-sale="${esc(sale.id)}">Lihat</button></td>
        </tr>
      `;
    })
    .join('');
}

/* ---------- Keranjang aksi ---------- */

function addToCart(id) {
  const product = productById(id);
  if (!product) return;
  const current = state.cart.get(id) || 0;
  if (current >= 99) {
    toast('Maksimal 99 porsi per menu.', 'error');
    return;
  }
  state.cart.set(id, current + 1);
  renderCart();
}

function changeQty(id, delta) {
  const current = state.cart.get(id) || 0;
  const next = current + delta;
  if (next <= 0) state.cart.delete(id);
  else if (next > 99) return;
  else state.cart.set(id, next);
  renderCart();
}

function clearCart() {
  if (state.cart.size === 0) return;
  state.cart.clear();
  el('discount-input').value = 0;
  el('cash-input').value = '';
  renderCart();
}

/* ---------- Pembayaran ---------- */

async function checkout() {
  if (state.busy || state.cart.size === 0) return;
  const { subtotal, discount, total, cash } = computeTotals();

  if (cash < total) {
    toast('Uang yang diterima masih kurang.', 'error');
    el('cash-input').focus();
    return;
  }

  state.busy = true;
  const payBtn = el('pay-btn');
  const defaultLabel = payBtn.dataset.label || payBtn.textContent;
  payBtn.dataset.label = defaultLabel;
  payBtn.textContent = 'Memproses...';
  payBtn.disabled = true;

  try {
    const payload = {
      items: [...state.cart.entries()].map(([id, qty]) => ({ id, qty })),
      discount,
      cash,
    };
    const data = await api('/api/sales', { method: 'POST', body: payload });

    state.cart.clear();
    el('discount-input').value = 0;
    el('cash-input').value = '';
    renderCart();
    showReceipt(data.sale);
    toast(`Pembayaran ${rupiah(subtotal - discount)} berhasil.`);

    await Promise.all([loadSummary(), loadSales()]);
  } catch (error) {
    toast(error.message, 'error');
  } finally {
    state.busy = false;
    el('pay-btn').textContent = defaultLabel;
    renderCart();
  }
}

/* ---------- Struk ---------- */

function receiptHtml(sale) {
  const rows = sale.items
    .map((item) => `
      <div class="receipt-item">
        <div class="receipt-item-main">
          <span>${esc(item.name)}</span>
          <strong>${rupiah(item.price * item.qty)}</strong>
        </div>
        <div class="receipt-item-meta">${item.qty} × ${rupiah(item.price)}</div>
      </div>
    `)
    .join('');

  return `
    <div class="receipt-store">
      <div class="receipt-logo" aria-hidden="true">🍜</div>
      <h3>Kantin Sehat</h3>
      <p>Jl. Merdeka No. 12, Kantin Sekolah</p>
      <p>Telp 0812-3456-7890</p>
    </div>
    <div class="receipt-divider"></div>
    <div class="receipt-meta">
      <div><span>No. struk</span><strong>${esc(sale.receiptNo)}</strong></div>
      <div><span>Waktu</span><strong>${dateTimeFmt.format(new Date(sale.createdAt))}</strong></div>
      <div><span>Kasir</span><strong>${esc(sale.cashier.name)}</strong></div>
    </div>
    <div class="receipt-divider"></div>
    <div class="receipt-items">${rows}</div>
    <div class="receipt-divider"></div>
    <div class="receipt-totals">
      <div><span>Subtotal</span><strong>${rupiah(sale.subtotal)}</strong></div>
      ${sale.discount > 0 ? `<div><span>Diskon</span><strong>-${rupiah(sale.discount)}</strong></div>` : ''}
      <div class="grand"><span>Total</span><strong>${rupiah(sale.total)}</strong></div>
      <div><span>Tunai</span><strong>${rupiah(sale.cash)}</strong></div>
      <div><span>Kembali</span><strong>${rupiah(sale.change)}</strong></div>
    </div>
    <div class="receipt-divider"></div>
    <p class="receipt-thanks">Terima kasih atas kunjungan Anda 🙏</p>
  `;
}

function showReceipt(sale) {
  const paper = el('receipt-paper');
  paper.innerHTML = receiptHtml(sale);
  const modal = el('receipt-modal');
  modal.hidden = false;
  document.body.style.overflow = 'hidden';
  el('print-receipt').focus({ preventScroll: true });
}

function closeReceipt() {
  el('receipt-modal').hidden = true;
  document.body.style.overflow = '';
}

/* ---------- Navigasi ---------- */

function setView(view) {
  state.view = view;
  document.querySelectorAll('.nav-item').forEach((item) => {
    item.classList.toggle('is-active', item.dataset.view === view);
  });
  el('view-kasir').hidden = view !== 'kasir';
  el('view-riwayat').hidden = view !== 'riwayat';
  el('view-title').textContent = view === 'kasir' ? 'Kasir' : 'Riwayat Transaksi';
  if (view === 'riwayat') {
    loadSales().catch((error) => toast(error.message, 'error'));
  }
}

/* ---------- Event ---------- */

function bindEvents() {
  el('product-grid').addEventListener('click', (event) => {
    const card = event.target.closest('[data-product]');
    if (card) addToCart(card.dataset.product);
  });

  el('category-chips').addEventListener('click', (event) => {
    const chip = event.target.closest('[data-category]');
    if (!chip) return;
    state.category = chip.dataset.category;
    renderCategories();
    renderProducts();
  });

  el('search-input').addEventListener('input', (event) => {
    state.query = event.target.value;
    renderProducts();
  });

  el('cart-list').addEventListener('click', (event) => {
    const button = event.target.closest('[data-cart-action]');
    if (!button) return;
    const { cartAction, id } = button.dataset;
    if (cartAction === 'inc') changeQty(id, 1);
    else if (cartAction === 'dec') changeQty(id, -1);
    else if (cartAction === 'remove') {
      state.cart.delete(id);
      renderCart();
    }
  });

  el('clear-cart').addEventListener('click', clearCart);

  el('discount-input').addEventListener('input', renderCart);
  el('cash-input').addEventListener('input', renderCart);
  el('cash-input').addEventListener('keydown', (event) => {
    if (event.key === 'Enter') {
      event.preventDefault();
      checkout();
    }
  });

  el('quick-cash').addEventListener('click', (event) => {
    const button = event.target.closest('[data-cash]');
    if (!button) return;
    const { total } = computeTotals();
    const value = button.dataset.cash === 'exact' ? total : Number(button.dataset.cash);
    el('cash-input').value = String(value || 0);
    renderCart();
  });

  el('pay-btn').addEventListener('click', checkout);

  el('logout-btn').addEventListener('click', async () => {
    try {
      await api('/api/logout', { method: 'POST' });
    } catch {
      /* abaikan, tetap arahkan ke halaman login */
    }
    window.location.replace('index.html');
  });

  document.querySelectorAll('.nav-item').forEach((item) => {
    item.addEventListener('click', () => setView(item.dataset.view));
  });

  el('refresh-sales').addEventListener('click', async () => {
    try {
      await loadSales();
      toast('Riwayat diperbarui.');
    } catch (error) {
      toast(error.message, 'error');
    }
  });

  el('history-body').addEventListener('click', (event) => {
    const button = event.target.closest('[data-sale]');
    if (!button) return;
    const sale = state.sales.find((item) => item.id === button.dataset.sale);
    if (sale) showReceipt(sale);
  });

  el('receipt-modal').addEventListener('click', (event) => {
    if (event.target.closest('[data-close]')) closeReceipt();
  });

  el('print-receipt').addEventListener('click', () => window.print());

  document.addEventListener('keydown', (event) => {
    if (event.key === 'Escape' && !el('receipt-modal').hidden) closeReceipt();
  });
}

/* ---------- Init ---------- */

async function init() {
  let session;
  try {
    session = await api('/api/session');
  } catch {
    return;
  }

  state.user = session.user;
  el('user-name').textContent = session.user.name;
  el('user-initial').textContent = session.user.name.trim().charAt(0).toUpperCase() || 'K';
  el('today-label').textContent = dateFmt.format(new Date());

  bindEvents();

  try {
    await loadProducts();
    renderCategories();
    renderProducts();
    renderCart();
    await Promise.all([loadSummary(), loadSales()]);
  } catch (error) {
    toast(error.message, 'error');
  }
}

init();
