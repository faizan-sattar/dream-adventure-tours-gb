const API = '/api';
let token = localStorage.getItem('adminToken') || null;

const loginScreen = document.getElementById('loginScreen');
const dashboard = document.getElementById('dashboard');
const loginForm = document.getElementById('loginForm');
const loginError = document.getElementById('loginError');

function authHeaders() {
  return { 'Authorization': `Bearer ${token}`, 'Content-Type': 'application/json' };
}

function showDashboard() {
  loginScreen.classList.add('hidden');
  dashboard.classList.remove('hidden');
  loadInquiries();
  loadPackages();
}

function showLogin(message) {
  localStorage.removeItem('adminToken');
  token = null;
  dashboard.classList.add('hidden');
  loginScreen.classList.remove('hidden');
  if (message) loginError.textContent = message;
}

if (token) showDashboard();

loginForm.addEventListener('submit', async (e) => {
  e.preventDefault();
  loginError.textContent = '';
  const password = document.getElementById('passwordInput').value;
  try {
    const res = await fetch(`${API}/admin/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ password })
    });
    const data = await res.json();
    if (!res.ok) throw new Error(data.error || 'Login failed');
    token = data.token;
    localStorage.setItem('adminToken', token);
    showDashboard();
  } catch (err) {
    loginError.textContent = err.message;
  }
});

document.getElementById('logoutBtn').addEventListener('click', async () => {
  try { await fetch(`${API}/admin/logout`, { method: 'POST', headers: authHeaders() }); } catch {}
  showLogin();
});

// ===== Tabs =====
document.querySelectorAll('.nav-btn').forEach(btn => {
  btn.addEventListener('click', () => {
    document.querySelectorAll('.nav-btn').forEach(b => b.classList.remove('active'));
    document.querySelectorAll('.tab-panel').forEach(p => p.classList.add('hidden'));
    btn.classList.add('active');
    document.getElementById(`tab-${btn.dataset.tab}`).classList.remove('hidden');
  });
});

// ===== Inquiries =====
async function loadInquiries() {
  const body = document.getElementById('inquiriesBody');
  body.innerHTML = `<tr><td colspan="8" class="empty-row">Loading...</td></tr>`;
  const res = await fetch(`${API}/inquiries`, { headers: authHeaders() });
  if (res.status === 401) return showLogin('Session expired, please login again.');
  const inquiries = await res.json();

  document.getElementById('inquiryCount').textContent = `${inquiries.length} total inquiries`;

  if (!inquiries.length) {
    body.innerHTML = `<tr><td colspan="8" class="empty-row">No inquiries yet.</td></tr>`;
    return;
  }

  body.innerHTML = inquiries.map(i => `
    <tr data-id="${i.id}">
      <td>${escapeHtml(i.name)}</td>
      <td>${escapeHtml(i.phone)}</td>
      <td>${escapeHtml(i.destination) || '—'}</td>
      <td>${escapeHtml(i.dates) || '—'}</td>
      <td style="max-width:220px;">${escapeHtml(i.message) || '—'}</td>
      <td>
        <select class="status-select" data-status="${i.status}">
          <option value="new" ${i.status === 'new' ? 'selected' : ''}>New</option>
          <option value="contacted" ${i.status === 'contacted' ? 'selected' : ''}>Contacted</option>
          <option value="confirmed" ${i.status === 'confirmed' ? 'selected' : ''}>Confirmed</option>
        </select>
      </td>
      <td>${new Date(i.createdAt).toLocaleDateString()}</td>
      <td><button class="del-btn" title="Delete">🗑️</button></td>
    </tr>
  `).join('');

  body.querySelectorAll('.status-select').forEach(sel => {
    sel.addEventListener('change', async () => {
      const id = sel.closest('tr').dataset.id;
      sel.dataset.status = sel.value;
      await fetch(`${API}/inquiries/${id}`, {
        method: 'PUT', headers: authHeaders(), body: JSON.stringify({ status: sel.value })
      });
    });
  });

  body.querySelectorAll('.del-btn').forEach(btn => {
    btn.addEventListener('click', async () => {
      const id = btn.closest('tr').dataset.id;
      if (!confirm('Delete this inquiry?')) return;
      await fetch(`${API}/inquiries/${id}`, { method: 'DELETE', headers: authHeaders() });
      loadInquiries();
    });
  });
}

// ===== Packages =====
async function loadPackages() {
  const grid = document.getElementById('pkgGrid');
  const res = await fetch(`${API}/packages`);
  const packages = await res.json();

  if (!packages.length) {
    grid.innerHTML = `<p style="color:var(--muted)">No destinations yet. Click "Add Destination" to create one.</p>`;
    return;
  }

  grid.innerHTML = packages.map(p => `
    <div class="pkg-card" data-id="${p.id}">
      <div class="thumb" style="background-image:url('${escapeAttr(p.imageUrl)}')"></div>
      <div class="body">
        ${p.tag ? `<span class="tag">${escapeHtml(p.tag)}</span>` : ''}
        <h4>${escapeHtml(p.title)}</h4>
        <p>${escapeHtml(p.description) || ''}</p>
        ${p.price ? `<div class="price">${escapeHtml(p.price)}</div>` : ''}
        <div class="card-actions">
          <button class="edit">Edit</button>
          <button class="delete">Delete</button>
        </div>
      </div>
    </div>
  `).join('');

  grid.querySelectorAll('.pkg-card').forEach(card => {
    const id = card.dataset.id;
    const pkg = packages.find(p => p.id === id);
    card.querySelector('.edit').addEventListener('click', () => openPkgModal(pkg));
    card.querySelector('.delete').addEventListener('click', async () => {
      if (!confirm(`Delete "${pkg.title}"?`)) return;
      await fetch(`${API}/packages/${id}`, { method: 'DELETE', headers: authHeaders() });
      loadPackages();
    });
  });
}

// ===== Package Modal =====
const pkgModal = document.getElementById('pkgModal');
const pkgForm = document.getElementById('pkgForm');

function openPkgModal(pkg) {
  document.getElementById('pkgModalTitle').textContent = pkg ? 'Edit Destination' : 'Add Destination';
  document.getElementById('pkgId').value = pkg ? pkg.id : '';
  document.getElementById('pkgTitle').value = pkg ? pkg.title : '';
  document.getElementById('pkgTag').value = pkg ? pkg.tag : '';
  document.getElementById('pkgDescription').value = pkg ? pkg.description : '';
  document.getElementById('pkgImage').value = pkg ? pkg.imageUrl : '';
  document.getElementById('pkgPrice').value = pkg ? pkg.price : '';
  pkgModal.classList.remove('hidden');
}

document.getElementById('addPackageBtn').addEventListener('click', () => openPkgModal(null));
document.getElementById('pkgCancelBtn').addEventListener('click', () => pkgModal.classList.add('hidden'));

pkgForm.addEventListener('submit', async (e) => {
  e.preventDefault();
  const id = document.getElementById('pkgId').value;
  const payload = {
    title: document.getElementById('pkgTitle').value.trim(),
    tag: document.getElementById('pkgTag').value.trim(),
    description: document.getElementById('pkgDescription').value.trim(),
    imageUrl: document.getElementById('pkgImage').value.trim(),
    price: document.getElementById('pkgPrice').value.trim()
  };

  const url = id ? `${API}/packages/${id}` : `${API}/packages`;
  const method = id ? 'PUT' : 'POST';
  const res = await fetch(url, { method, headers: authHeaders(), body: JSON.stringify(payload) });

  if (res.status === 401) return showLogin('Session expired, please login again.');

  pkgModal.classList.add('hidden');
  loadPackages();
});

function escapeHtml(str) {
  if (!str) return '';
  return String(str).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
}
function escapeAttr(str) {
  return escapeHtml(str).replace(/'/g, '&#39;');
}
