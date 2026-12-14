// public/js/api.js
async function api(path, options = {}) {
  const res = await fetch(path, {
    headers: { 'Content-Type': 'application/json' },
    credentials: 'same-origin',
    ...options,
    body: options.body ? JSON.stringify(options.body) : undefined
  });
  const json = await res.json().catch(() => ({ success: false, error: 'Invalid response' }));
  if (!res.ok || !json.success) throw new Error(json.error || 'Request failed');
  return json.data;
}

function toast(message, type = 'info') {
  const el = document.createElement('div');
  el.className = `toast ${type}`;
  el.textContent = message;
  document.body.appendChild(el);
  setTimeout(() => el.remove(), 3200);
}

async function getMe() {
  return api('/api/auth/me');
}

function escapeHtml(str = '') {
  return String(str)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#039;');
}

function statusBadge(status) {
  const map = {
    pending:  { label: 'Pending',  cls: 'badge-pending' },
    approved: { label: 'Approved', cls: 'badge-approved' },
    rejected: { label: 'Rejected', cls: 'badge-rejected' },
    archived: { label: 'Archived', cls: 'badge-archived' }
  };
  const m = map[status] || { label: status, cls: '' };
  return `<span class="badge ${m.cls}">${escapeHtml(m.label)}</span>`;
}

function categoryBadge(category) {
  const labels = {
    project: '🛠 Project',
    event: '🎉 Event',
    improvement: '✨ Improvement'
  };
  return `<span class="badge badge-category">${escapeHtml(labels[category] || category)}</span>`;
}

function avatarHtml(username = '?', avatarUrl = null, large = false) {
  const sizeCls = large ? 'avatar avatar-lg' : 'avatar';
  if (avatarUrl) {
    return `<img class="${sizeCls}" src="${escapeHtml(avatarUrl)}" alt="${escapeHtml(username)}">`;
  }
  const initial = (username || '?').trim().charAt(0).toUpperCase();
  return `<span class="${sizeCls}">${escapeHtml(initial)}</span>`;
}

function formatDate(dt) {
  if (!dt) return '';
  const d = new Date(dt.replace(' ', 'T') + (dt.endsWith('Z') ? '' : 'Z'));
  return isNaN(d.getTime()) ? dt : d.toLocaleDateString(undefined, { month: 'short', day: 'numeric', year: 'numeric' });
}

async function renderNav(activePath = '') {
  const nav = document.getElementById('navbar');
  if (!nav) return;

  let user = null;
  try { user = await getMe(); } catch {}

  const link = (href, text) =>
    `<a class="nav-link ${activePath === href ? 'active' : ''}" href="${href}">${text}</a>`;

  let rightLinks = `${link('/', 'Feed')}`;
  if (user) {
    rightLinks += `
      ${link('/propose.html', '+ Propose Idea')}
      ${link('/my-ideas.html', 'My Ideas')}
      ${link('/profile.html', `Profile (${escapeHtml(user.username)})`)}
      ${user.role === 'admin' ? link('/admin.html', 'Admin') : ''}
      <button id="logoutBtn" class="btn btn-sm" type="button">Log out</button>
    `;
  } else {
    rightLinks += `
      ${link('/login.html', 'Log in')}
      <a class="btn btn-primary btn-sm" href="/signup.html">Sign up</a>
    `;
  }

  nav.innerHTML = `
    <div class="nav-inner">
      <a class="brand" href="/">
        <span class="brand-mark">💡</span>
        <span>IdeaHub</span>
      </a>
      <nav class="nav-links">${rightLinks}</nav>
    </div>
  `;

  const logoutBtn = document.getElementById('logoutBtn');
  if (logoutBtn) {
    logoutBtn.addEventListener('click', async () => {
      try {
        await api('/api/auth/logout', { method: 'POST' });
        window.location.href = '/';
      } catch (err) {
        toast(err.message, 'error');
      }
    });
  }

  return user;
}