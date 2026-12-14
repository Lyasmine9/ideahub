// public/js/my-ideas.js
let allMine = [];
let activeFilter = 'all';

function renderMyIdeas() {
  const list = document.getElementById('myIdeasList');
  const items = activeFilter === 'all'
    ? allMine
    : allMine.filter((i) => i.status === activeFilter);

  if (!items.length) {
    list.innerHTML = `
      <div class="empty-state">
        <h3>No ideas in this view</h3>
        <p>Ready to share something with the club?</p>
        <a class="btn btn-primary" href="/propose.html">Propose an Idea</a>
      </div>
    `;
    return;
  }

  list.innerHTML = items.map((idea) => `
    <article class="card">
      <div style="display:flex; justify-content:space-between; gap:0.75rem; flex-wrap:wrap; align-items:flex-start;">
        <div>
          <div style="display:flex; gap:0.45rem; flex-wrap:wrap; margin-bottom:0.5rem;">
            ${statusBadge(idea.status)}
            ${categoryBadge(idea.category)}
            ${idea.is_featured ? '<span class="badge badge-featured">⭐ Staff Pick</span>' : ''}
          </div>
          <h2 class="idea-title">
            <a href="/idea.html?id=${idea.id}">${escapeHtml(idea.title)}</a>
          </h2>
        </div>
        <div style="display:flex; gap:0.5rem; flex-wrap:wrap;">
          <button class="btn btn-sm edit-btn" data-id="${idea.id}">
            ${idea.status === 'rejected' ? 'Edit & Resubmit' : 'Edit'}
          </button>
          <button class="btn btn-danger btn-sm delete-btn" data-id="${idea.id}">Withdraw</button>
        </div>
      </div>

      <p class="idea-desc">${escapeHtml(idea.description)}</p>

      ${idea.status === 'rejected' && idea.rejection_reason ? `
        <div class="callout callout-danger">
          <strong>Admin feedback:</strong> ${escapeHtml(idea.rejection_reason)}
        </div>
      ` : ''}

      <div class="idea-meta">
        <span>Submitted: ${formatDate(idea.created_at)}</span>
        ${idea.published_at ? `<span>Published: ${formatDate(idea.published_at)}</span>` : ''}
        <span>▲ ${idea.vote_count} votes</span>
        <span>💬 ${idea.comment_count} comments</span>
      </div>
    </article>
  `).join('');

  list.querySelectorAll('.edit-btn').forEach((btn) => {
    btn.addEventListener('click', () => openEditModal(Number(btn.dataset.id)));
  });

  list.querySelectorAll('.delete-btn').forEach((btn) => {
    btn.addEventListener('click', async () => {
      if (!confirm('Withdraw and permanently delete this idea?')) return;
      try {
        await api(`/api/ideas/${btn.dataset.id}`, { method: 'DELETE' });
        toast('Idea withdrawn.', 'success');
        await loadMyIdeas();
      } catch (err) {
        toast(err.message, 'error');
      }
    });
  });
}

function openEditModal(id) {
  const idea = allMine.find((i) => i.id === id);
  if (!idea) return;

  document.getElementById('editId').value = idea.id;
  document.getElementById('editTitle').value = idea.title;
  document.getElementById('editCategory').value = idea.category;
  document.getElementById('editDescription').value = idea.description;

  const warning = document.getElementById('editWarning');
  const saveBtn = document.getElementById('saveEditBtn');
  if (idea.status === 'approved') {
    warning.style.display = 'block';
    warning.textContent = 'BR14: Editing a published idea removes it from the public feed and sends it back to Pending for re-review.';
    saveBtn.textContent = 'Save & Send for Re-review';
  } else if (idea.status === 'rejected') {
    warning.style.display = 'block';
    warning.textContent = 'BR13: Saving changes will resubmit this idea to Pending for admin review.';
    saveBtn.textContent = 'Resubmit for Review';
  } else {
    warning.style.display = 'none';
    saveBtn.textContent = 'Save Changes';
  }

  document.getElementById('editModal').classList.add('open');
}

async function loadMyIdeas() {
  allMine = await api('/api/ideas/mine');
  renderMyIdeas();
}

(async function init() {
  const user = await renderNav('/my-ideas.html');
  if (!user) {
    window.location.href = '/login.html';
    return;
  }

  document.querySelectorAll('#statusTabs .chip').forEach((chip) => {
    chip.addEventListener('click', () => {
      document.querySelectorAll('#statusTabs .chip').forEach((c) => c.classList.remove('active'));
      chip.classList.add('active');
      activeFilter = chip.dataset.status;
      renderMyIdeas();
    });
  });

  document.getElementById('cancelEditBtn').addEventListener('click', () => {
    document.getElementById('editModal').classList.remove('open');
  });

  document.getElementById('editForm').addEventListener('submit', async (e) => {
    e.preventDefault();
    const id = document.getElementById('editId').value;
    try {
      await api(`/api/ideas/${id}`, {
        method: 'PATCH',
        body: {
          title: document.getElementById('editTitle').value.trim(),
          category: document.getElementById('editCategory').value,
          description: document.getElementById('editDescription').value.trim()
        }
      });
      document.getElementById('editModal').classList.remove('open');
      toast('Idea updated!', 'success');
      await loadMyIdeas();
    } catch (err) {
      toast(err.message, 'error');
    }
  });

  try {
    await loadMyIdeas();
  } catch (err) {
    document.getElementById('myIdeasList').innerHTML =
      `<div class="callout callout-danger">${escapeHtml(err.message)}</div>`;
  }
})();