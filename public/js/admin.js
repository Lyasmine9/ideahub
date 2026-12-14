// public/js/admin.js
let activeTab = 'pending';
let pendingIdeas = [];
let allIdeas = [];
let allComments = [];

async function loadAdminData() {
  const [pending, ideas, comments] = await Promise.all([
    api('/api/admin/pending'),
    api('/api/admin/ideas'),
    api('/api/admin/comments')
  ]);
  pendingIdeas = pending;
  allIdeas = ideas;
  allComments = comments;

  const approvedCount = allIdeas.filter((i) => i.status === 'approved').length;
  const archivedCount = allIdeas.filter((i) => i.status === 'archived').length;

  document.getElementById('statsStrip').innerHTML = `
    <div class="stat-card"><div class="num">${allIdeas.length}</div><div class="lbl">Total Ideas</div></div>
    <div class="stat-card"><div class="num">${pendingIdeas.length}</div><div class="lbl">Pending Review</div></div>
    <div class="stat-card"><div class="num">${approvedCount}</div><div class="lbl">Approved / Live</div></div>
    <div class="stat-card"><div class="num">${archivedCount}</div><div class="lbl">Archived</div></div>
  `;

  renderTab();
}

function renderTab() {
  const container = document.getElementById('adminContent');

  if (activeTab === 'pending') {
    if (!pendingIdeas.length) {
      container.innerHTML = `<div class="empty-state"><h3>Inbox zero 🎉</h3><p>No pending ideas waiting for review.</p></div>`;
      return;
    }

    container.innerHTML = pendingIdeas.map((idea) => `
      <article class="card">
        <div style="display:flex; justify-content:space-between; gap:1rem; flex-wrap:wrap;">
          <div>
            <div style="display:flex; gap:0.45rem; margin-bottom:0.4rem;">
              ${statusBadge(idea.status)}
              ${categoryBadge(idea.category)}
            </div>
            <h2 class="idea-title">${escapeHtml(idea.title)}</h2>
            <small style="color:var(--muted);">By ${escapeHtml(idea.author_username)} · ${formatDate(idea.created_at)}</small>
          </div>
          <div style="display:flex; gap:0.5rem; align-items:flex-start;">
            <button class="btn btn-success btn-sm approve-btn" data-id="${idea.id}">✅ Approve</button>
            <button class="btn btn-danger btn-sm reject-btn" data-id="${idea.id}">❌ Reject</button>
          </div>
        </div>
        <p style="margin-bottom:0;">${escapeHtml(idea.description)}</p>
      </article>
    `).join('');

    container.querySelectorAll('.approve-btn').forEach((btn) => {
      btn.addEventListener('click', async () => {
        try {
          await api(`/api/admin/ideas/${btn.dataset.id}/approve`, { method: 'POST' });
          toast('Idea approved and published!', 'success');
          await loadAdminData();
        } catch (err) {
          toast(err.message, 'error');
        }
      });
    });

    container.querySelectorAll('.reject-btn').forEach((btn) => {
      btn.addEventListener('click', () => {
        document.getElementById('rejectIdeaId').value = btn.dataset.id;
        document.getElementById('rejectReason').value = '';
        document.getElementById('rejectModal').classList.add('open');
      });
    });
    return;
  }

  if (activeTab === 'published') {
    const managed = allIdeas.filter((i) => i.status === 'approved' || i.status === 'archived');
    if (!managed.length) {
      container.innerHTML = `<div class="empty-state"><p>No approved or archived ideas yet.</p></div>`;
      return;
    }

    container.innerHTML = managed.map((idea) => `
      <article class="card">
        <div style="display:flex; justify-content:space-between; gap:1rem; flex-wrap:wrap; align-items:flex-start;">
          <div>
            <div style="display:flex; gap:0.45rem; flex-wrap:wrap; margin-bottom:0.4rem;">
              ${statusBadge(idea.status)}
              ${categoryBadge(idea.category)}
              ${idea.is_featured ? '<span class="badge badge-featured">⭐ Featured</span>' : ''}
            </div>
            <h2 class="idea-title"><a href="/idea.html?id=${idea.id}">${escapeHtml(idea.title)}</a></h2>
            <small style="color:var(--muted);">By ${escapeHtml(idea.author_username)} · ▲ ${idea.vote_count} votes</small>
          </div>
          <div style="display:flex; gap:0.5rem; flex-wrap:wrap;">
            ${idea.status === 'approved' ? `
              <button class="btn btn-warning btn-sm pin-btn" data-id="${idea.id}" data-featured="${idea.is_featured ? '1' : '0'}">
                ${idea.is_featured ? 'Unpin' : '⭐ Pin'}
              </button>
              <button class="btn btn-danger btn-sm archive-btn" data-id="${idea.id}">Archive</button>
            ` : ''}
          </div>
        </div>
      </article>
    `).join('');

    container.querySelectorAll('.pin-btn').forEach((btn) => {
      btn.addEventListener('click', async () => {
        const isFeatured = btn.dataset.featured === '1';
        try {
          await api(`/api/admin/ideas/${btn.dataset.id}/${isFeatured ? 'unpin' : 'pin'}`, { method: 'POST' });
          toast(isFeatured ? 'Idea unpinned.' : 'Idea pinned as Featured!', 'success');
          await loadAdminData();
        } catch (err) {
          toast(err.message, 'error');
        }
      });
    });

    container.querySelectorAll('.archive-btn').forEach((btn) => {
      btn.addEventListener('click', async () => {
        if (!confirm('Archive this idea? It will be removed from the public feed and voting/comments will close.')) return;
        try {
          await api(`/api/admin/ideas/${btn.dataset.id}/archive`, { method: 'POST' });
          toast('Idea archived.', 'success');
          await loadAdminData();
        } catch (err) {
          toast(err.message, 'error');
        }
      });
    });
    return;
  }

  // Comments moderation tab
  if (!allComments.length) {
    container.innerHTML = `<div class="empty-state"><p>No comments to moderate.</p></div>`;
    return;
  }

  container.innerHTML = allComments.map((c) => `
    <article class="card">
      <div style="display:flex; justify-content:space-between; gap:1rem; align-items:flex-start;">
        <div>
          <strong>${escapeHtml(c.username)}</strong>
          <span style="color:var(--muted);"> on <a href="/idea.html?id=${c.idea_id}">${escapeHtml(c.idea_title)}</a></span>
          <div style="margin-top:0.35rem;">${escapeHtml(c.content)}</div>
        </div>
        <button class="btn btn-danger btn-sm mod-delete-comment" data-id="${c.id}">Remove</button>
      </div>
    </article>
  `).join('');

  container.querySelectorAll('.mod-delete-comment').forEach((btn) => {
    btn.addEventListener('click', async () => {
      if (!confirm('Remove this comment?')) return;
      try {
        await api(`/api/comments/${btn.dataset.id}`, { method: 'DELETE' });
        toast('Comment removed.', 'success');
        await loadAdminData();
      } catch (err) {
        toast(err.message, 'error');
      }
    });
  });
}

(async function init() {
  const user = await renderNav('/admin.html');
  if (!user || user.role !== 'admin') {
    toast('Admin access required.', 'error');
    window.location.href = '/';
    return;
  }

  document.querySelectorAll('#adminTabs .chip').forEach((chip) => {
    chip.addEventListener('click', () => {
      document.querySelectorAll('#adminTabs .chip').forEach((c) => c.classList.remove('active'));
      chip.classList.add('active');
      activeTab = chip.dataset.tab;
      renderTab();
    });
  });

  document.getElementById('cancelRejectBtn').addEventListener('click', () => {
    document.getElementById('rejectModal').classList.remove('open');
  });

  document.getElementById('rejectForm').addEventListener('submit', async (e) => {
    e.preventDefault();
    const id = document.getElementById('rejectIdeaId').value;
    const rejection_reason = document.getElementById('rejectReason').value.trim();
    if (!rejection_reason) return;
    try {
      await api(`/api/admin/ideas/${id}/reject`, {
        method: 'POST',
        body: { rejection_reason }
      });
      document.getElementById('rejectModal').classList.remove('open');
      toast('Idea rejected with feedback.', 'success');
      await loadAdminData();
    } catch (err) {
      toast(err.message, 'error');
    }
  });

  try {
    await loadAdminData();
  } catch (err) {
    document.getElementById('adminContent').innerHTML =
      `<div class="callout callout-danger">${escapeHtml(err.message)}</div>`;
  }
})();