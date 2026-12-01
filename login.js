'use strict';

const loginForm = document.getElementById('login-form');
const registerForm = document.getElementById('register-form');
const authTitle = document.getElementById('auth-title');
const authSubtitle = document.getElementById('auth-subtitle');
const messageBox = document.getElementById('form-message');

const COPY = {
  login: {
    title: 'Selamat datang kembali 👋',
    subtitle: 'Masuk untuk mulai melayani pesanan hari ini.',
  },
  register: {
    title: 'Buat akun kasir baru',
    subtitle: 'Isi data singkat, akun langsung siap dipakai.',
  },
};

let busy = false;

function hideMessage() {
  messageBox.hidden = true;
  messageBox.textContent = '';
}

function showMessage(text, type = 'error') {
  messageBox.hidden = false;
  messageBox.textContent = text;
  messageBox.dataset.type = type;
}

function setMode(mode) {
  document.querySelectorAll('.tab').forEach((tab) => {
    const active = tab.dataset.mode === mode;
    tab.classList.toggle('is-active', active);
    tab.setAttribute('aria-selected', String(active));
  });
  loginForm.hidden = mode !== 'login';
  registerForm.hidden = mode !== 'register';
  authTitle.textContent = COPY[mode].title;
  authSubtitle.textContent = COPY[mode].subtitle;
  hideMessage();
}

document.querySelectorAll('[data-mode]').forEach((element) => {
  element.addEventListener('click', () => setMode(element.dataset.mode));
});

document.querySelectorAll('[data-reveal]').forEach((button) => {
  button.addEventListener('click', () => {
    const input = button.parentElement.querySelector('input');
    const show = input.type === 'password';
    input.type = show ? 'text' : 'password';
    button.textContent = show ? 'Sembunyi' : 'Lihat';
  });
});

function setBusy(form, label) {
  const button = form.querySelector('.submit-btn');
  if (!button.dataset.label) button.dataset.label = button.textContent;
  button.disabled = Boolean(label);
  button.textContent = label || button.dataset.label;
}

async function postJson(url, payload) {
  return window.LocalPOS.request(url, { method: 'POST', body: payload });
}

loginForm.addEventListener('submit', async (event) => {
  event.preventDefault();
  if (busy) return;
  if (!loginForm.reportValidity()) return;

  const data = new FormData(loginForm);
  const username = String(data.get('username') || '').trim();
  const password = String(data.get('password') || '');

  if (!username || !password) {
    showMessage('Username dan password wajib diisi.');
    return;
  }

  busy = true;
  hideMessage();
  setBusy(loginForm, 'Memeriksa...');

  try {
    await postJson('/api/login', { username, password });
    showMessage('Berhasil masuk. Mengalihkan ke dashboard...', 'success');
    window.location.replace('dashboard.html');
  } catch (error) {
    showMessage(error.message);
    busy = false;
    setBusy(loginForm, null);
  }
});

registerForm.addEventListener('submit', async (event) => {
  event.preventDefault();
  if (busy) return;
  if (!registerForm.reportValidity()) return;

  const data = new FormData(registerForm);
  const name = String(data.get('name') || '').trim();
  const username = String(data.get('username') || '').trim().toLowerCase();
  const password = String(data.get('password') || '');
  const confirm = String(data.get('confirm') || '');

  if (name.length < 2) return showMessage('Nama minimal 2 karakter.');
  if (!/^[a-z0-9._]{3,20}$/.test(username)) {
    return showMessage('Username 3–20 karakter: huruf kecil, angka, titik, atau garis bawah (tanpa spasi).');
  }
  if (password.length < 6) return showMessage('Password minimal 6 karakter.');
  if (password !== confirm) return showMessage('Ulangi password dengan benar.');

  busy = true;
  hideMessage();
  setBusy(registerForm, 'Membuat akun...');

  try {
    await postJson('/api/register', { name, username, password });
    showMessage('Akun berhasil dibuat. Mengalihkan ke dashboard...', 'success');
    window.location.replace('dashboard.html');
  } catch (error) {
    showMessage(error.message);
    busy = false;
    setBusy(registerForm, null);
  }
});

// Fokus ke kolom pertama saat halaman dibuka
const firstInput = loginForm.querySelector('input');
if (firstInput) firstInput.focus({ preventScroll: true });
