'use strict';

/*
 * store.js — "server" versi browser untuk POS Kantin.
 * Semua data (akun, sesi, menu, transaksi) disimpan di localStorage perangkat,
 * jadi aplikasi bisa jalan langsung dari file HTML tanpa Node/terminal.
 */

(function () {
  const MENU = [
    { id: 'nasi-goreng', name: 'Nasi Goreng Spesial', category: 'Makanan', price: 15000, emoji: '🍚', note: 'Telur, ayam, kerupuk' },
    { id: 'mie-ayam', name: 'Mie Ayam Bakso', category: 'Makanan', price: 14000, emoji: '🍜', note: 'Porsi sedang' },
    { id: 'ayam-geprek', name: 'Nasi Ayam Geprek', category: 'Makanan', price: 16000, emoji: '🍗', note: 'Sambal bawang' },
    { id: 'bakso-sapi', name: 'Bakso Sapi Kuah', category: 'Makanan', price: 15000, emoji: '🍲', note: '5 butir bakso' },
    { id: 'sate-ayam', name: 'Sate Ayam', category: 'Makanan', price: 18000, emoji: '🍢', note: '10 tusuk + lontong' },
    { id: 'nasi-uduk', name: 'Nasi Uduk Ayam', category: 'Makanan', price: 15000, emoji: '🍛', note: 'Ayam goreng + sambal' },
    { id: 'es-teh', name: 'Es Teh Manis', category: 'Minuman', price: 4000, emoji: '🧋', note: 'Gelas 500 ml' },
    { id: 'es-jeruk', name: 'Es Jeruk Segar', category: 'Minuman', price: 6000, emoji: '🍊', note: 'Perasan jeruk asli' },
    { id: 'kopi-hitam', name: 'Kopi Hitam', category: 'Minuman', price: 5000, emoji: '☕', note: 'Panas / dingin' },
    { id: 'susu-dingin', name: 'Susu Dingin', category: 'Minuman', price: 7000, emoji: '🥛', note: 'Coklat / putih' },
    { id: 'air-mineral', name: 'Air Mineral', category: 'Minuman', price: 3000, emoji: '💧', note: 'Botol 600 ml' },
    { id: 'pisang-goreng', name: 'Pisang Goreng', category: 'Camilan', price: 5000, emoji: '🍌', note: 'Isi 3 potong' },
    { id: 'tahu-isi', name: 'Tahu Isi', category: 'Camilan', price: 3000, emoji: '🥟', note: 'Isi 2 buah' },
    { id: 'roti-bakar', name: 'Roti Bakar Coklat', category: 'Camilan', price: 8000, emoji: '🍞', note: 'Keju / coklat' },
    { id: 'kentang', name: 'Kentang Goreng', category: 'Camilan', price: 10000, emoji: '🍟', note: 'Saus mayones' },
  ];

  const KEY = {
    users: 'poskantin.v1.users',
    sales: 'poskantin.v1.sales',
    session: 'poskantin.v1.session',
  };
  const SESSION_TTL = 12 * 60 * 60 * 1000; // 12 jam

  /* ---------- Penyimpanan (localStorage, dengan cadangan di memori) ---------- */

  const memory = new Map();

  const storage = {
    get(key) {
      try {
        return window.localStorage.getItem(key);
      } catch {
        return memory.has(key) ? memory.get(key) : null;
      }
    },
    set(key, value) {
      try {
        window.localStorage.setItem(key, value);
      } catch {
        memory.set(key, value);
      }
    },
  };

  function readArray(key) {
    try {
      const parsed = JSON.parse(storage.get(key) || '[]');
      return Array.isArray(parsed) ? parsed : [];
    } catch {
      return [];
    }
  }

  const writeJson = (key, value) => storage.set(key, JSON.stringify(value));

  const toInt = (value, fallback = 0) => {
    const number = Math.floor(Number(value));
    return Number.isFinite(number) ? number : fallback;
  };

  const fail = (message, status = 400) => {
    const error = new Error(message);
    error.status = status;
    return error;
  };

  function randomId() {
    try {
      if (window.crypto && typeof window.crypto.randomUUID === 'function') {
        return window.crypto.randomUUID();
      }
    } catch {
      /* pakai cadangan di bawah */
    }
    return 'id-' + Date.now().toString(36) + '-' + Math.random().toString(36).slice(2, 10);
  }

  async function hashPassword(password, salt) {
    const text = salt + ':' + password;
    const subtle = window.crypto && window.crypto.subtle;
    if (subtle) {
      try {
        const bytes = new TextEncoder().encode(text);
        const digest = await subtle.digest('SHA-256', bytes);
        return Array.from(new Uint8Array(digest), (byte) => byte.toString(16).padStart(2, '0')).join('');
      } catch {
        /* lanjut ke cadangan */
      }
    }
    let hash = 0x811c9dc5;
    for (let i = 0; i < text.length; i += 1) {
      hash ^= text.charCodeAt(i);
      hash = Math.imul(hash, 0x01000193) >>> 0;
    }
    return 'fnv' + hash.toString(16);
  }

  const newSalt = () => randomId().replace(/-/g, '').slice(0, 16);

  const publicUser = (user) => ({ id: user.id, name: user.name, username: user.username });

  async function seedDemoUser() {
    const users = readArray(KEY.users);
    if (users.some((user) => user.username === 'kasir')) return;
    const salt = newSalt();
    users.push({
      id: randomId(),
      name: 'Kasir Demo',
      username: 'kasir',
      salt,
      hash: await hashPassword('kasir123', salt),
      createdAt: new Date().toISOString(),
    });
    writeJson(KEY.users, users);
  }

  const ready = seedDemoUser().catch(() => {});

  /* ---------- Sesi ---------- */

  function readSession() {
    try {
      return JSON.parse(storage.get(KEY.session) || 'null');
    } catch {
      return null;
    }
  }

  function currentUser() {
    const session = readSession();
    if (!session || !session.userId) return null;
    if (Number(session.expires) < Date.now()) {
      storage.set(KEY.session, 'null');
      return null;
    }
    return readArray(KEY.users).find((user) => user.id === session.userId) || null;
  }

  function startSession(user) {
    storage.set(KEY.session, JSON.stringify({ userId: user.id, expires: Date.now() + SESSION_TTL }));
  }

  function endSession() {
    storage.set(KEY.session, 'null');
  }

  function onLoginPage() {
    try {
      const path = String(window.location.pathname || '');
      return path.endsWith('index.html') || path.endsWith('/') || path === '';
    } catch {
      return true;
    }
  }

  function kickToLogin() {
    if (onLoginPage()) return;
    try {
      window.location.replace('index.html');
    } catch {
      /* abaikan */
    }
  }

  /* ---------- Tanggal & nomor struk (zona Asia/Jakarta) ---------- */

  function jakartaKey(date = new Date()) {
    return new Intl.DateTimeFormat('en-CA', {
      timeZone: 'Asia/Jakarta',
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
    }).format(date);
  }

  /* ---------- Endpoint ---------- */

  async function dispatch(route, method, body) {
    const requireUser = () => {
      const user = currentUser();
      if (!user) {
        kickToLogin();
        throw fail('Silakan masuk terlebih dahulu.', 401);
      }
      return user;
    };

    if (route === '/api/session' && method === 'GET') {
      return { user: publicUser(requireUser()) };
    }

    if (route === '/api/register' && method === 'POST') {
      const name = String(body.name || '').trim();
      const username = String(body.username || '').trim().toLowerCase();
      const password = String(body.password || '');

      if (name.length < 2 || name.length > 60) throw fail('Nama harus 2–60 karakter.');
      if (!/^[a-z0-9._]{3,20}$/.test(username)) {
        throw fail('Username 3–20 karakter: huruf kecil, angka, titik, atau garis bawah.');
      }
      if (password.length < 6) throw fail('Password minimal 6 karakter.');

      const users = readArray(KEY.users);
      if (users.some((user) => user.username === username)) {
        throw fail('Username sudah dipakai. Coba yang lain.', 409);
      }

      const salt = newSalt();
      const user = {
        id: randomId(),
        name,
        username,
        salt,
        hash: await hashPassword(password, salt),
        createdAt: new Date().toISOString(),
      };
      users.push(user);
      writeJson(KEY.users, users);
      startSession(user);
      return { user: publicUser(user) };
    }

    if (route === '/api/login' && method === 'POST') {
      const username = String(body.username || '').trim().toLowerCase();
      const password = String(body.password || '');
      if (!username || !password) throw fail('Username dan password wajib diisi.');

      const user = readArray(KEY.users).find((item) => item.username === username);
      if (!user) throw fail('Username atau password salah.', 401);

      const candidate = await hashPassword(password, user.salt || '');
      if (candidate !== user.hash) throw fail('Username atau password salah.', 401);

      startSession(user);
      return { user: publicUser(user) };
    }

    if (route === '/api/logout' && method === 'POST') {
      endSession();
      return { ok: true };
    }

    if (route === '/api/products' && method === 'GET') {
      requireUser();
      return { products: MENU };
    }

    if (route === '/api/summary' && method === 'GET') {
      requireUser();
      const today = jakartaKey();
      const todaySales = readArray(KEY.sales).filter((sale) => sale.dateKey === today);
      return {
        today: {
          count: todaySales.length,
          revenue: todaySales.reduce((sum, sale) => sum + sale.total, 0),
          items: todaySales.reduce(
            (sum, sale) => sum + sale.items.reduce((qty, item) => qty + item.qty, 0),
            0
          ),
        },
      };
    }

    if (route === '/api/sales' && method === 'GET') {
      requireUser();
      const sales = readArray(KEY.sales);
      return { sales: sales.slice(-50).reverse() };
    }

    if (route === '/api/sales' && method === 'POST') {
      const user = requireUser();

      if (!Array.isArray(body.items) || body.items.length === 0) throw fail('Keranjang masih kosong.');

      const lineItems = [];
      for (const raw of body.items) {
        const product = MENU.find((item) => item.id === raw.id);
        const qty = toInt(raw.qty, 0);
        if (!product) throw fail('Ada menu yang tidak dikenal.');
        if (qty < 1 || qty > 99) throw fail('Jumlah item harus 1–99.');
        lineItems.push({ id: product.id, name: product.name, price: product.price, qty });
      }

      const subtotal = lineItems.reduce((sum, item) => sum + item.price * item.qty, 0);
      const discount = Math.min(Math.max(toInt(body.discount, 0), 0), subtotal);
      const total = subtotal - discount;
      const cash = toInt(body.cash, 0);

      if (cash < total) throw fail('Uang yang diterima kurang dari total pembayaran.');

      const sales = readArray(KEY.sales);
      const now = new Date();
      const dateKey = jakartaKey(now);
      const sequence = sales.filter((sale) => sale.dateKey === dateKey).length + 1;

      const sale = {
        id: randomId(),
        receiptNo: 'INV-' + dateKey.replace(/-/g, '') + '-' + String(sequence).padStart(3, '0'),
        dateKey,
        createdAt: now.toISOString(),
        cashier: publicUser(user),
        items: lineItems,
        subtotal,
        discount,
        total,
        cash,
        change: cash - total,
      };

      sales.push(sale);
      writeJson(KEY.sales, sales);
      return { sale };
    }

    throw fail('Alamat tidak dikenal: ' + route, 404);
  }

  async function request(path, options) {
    await ready;
    const settings = options || {};
    const method = String(settings.method || 'GET').toUpperCase();
    const route = String(path || '').split('?')[0];
    const body = settings.body || {};

    try {
      return await dispatch(route, method, body);
    } catch (error) {
      if (error && error.status === 401) kickToLogin();
      throw error;
    }
  }

  window.LocalPOS = {
    request,
    MENU,
    currentUser,
    publicUser,
    jakartaKey,
  };
})();
