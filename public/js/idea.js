// public/js/idea.js
let currentUser = null;
const ideaId = new URLSearchParams(window.location.search).get('id');

async function loadIdea() {
  const container = document.getElementById('ideaContainer');
  if (!ideaId) {
    container.innerHTML = `<div class="callout callout-danger">Missing idea ID.</div>`;
    return;
  }

  try {
    const idea = await api(`/api/ideas/${ideaId}`);
    document.title = `${idea.title} — IdeaHub`;

    const archivedBanner = idea.status === 'archived'
      ? `<div class="callout callout-muted">This idea is archived — voting and comments are closed.</div>`
      : '';

    const nonPublicBanner = idea.status !== 'approved' && idea.status !== 'archived'
      ? `<div class="callout callout-warning">This idea is currently <strong>${escapeHtml(idea.status)}</strong> and not visible on the public feed.</div>`
      : '';

    const canInteract = idea.status === 'approved';

    const commentsHtml = idea.comments.length
      ? idea.comments.map((c) => {
          const canDelete = currentUser && (currentUser.id === c.user_id || currentUser.role === 'admin');
          const edited = c.updated_at && c.created_at && c.updated_at !== c.created_at;
          return `
            <div class="comment-item">
              <div class="comment-head">
                <span class="author-chip">
                  ${avatarHtml(c.username, c.avatar_url)}
                  <strong>${escapeHtml(c.username)}</strong>
                  <span style="color:var(--muted); font-size:0.82rem;">
                    · ${formatDate(c.created_at)}${edited ? ' (edited)' : ''}
                  </span>
                </span>
                ${canDelete ? `<button class="btn btn-danger btn-sm delete-comment-btn" data-id="${c.id}">Delete</button>` : ''}
              </div>
              <div>${escapeHtml(c.content)}</div>
            </div>
          `;
        }).join('')
      : `<p style="color:var(--muted);">No comments yet. Start the discussion!</p>`;

    const commentBoxHtml = currentUser
      ? (canInteract
          ? `
            <form id="commentForm" style="margin-top:1rem;">
              <div class="form-group">
                <label for="commentInput">Add a comment</label>
                <textarea id="commentInput" placeholder="Share constructive feedback or ask a question..." required></textarea>
              </div>
              <button class="btn btn-primary" type="submit">Post Comment</button>
            </form>
          `
          : '')
      : `<div class="callout callout-info"><a href="/login.html">Log in</a> or <a href="/signup.html">sign up</a> to vote and join the discussion.</div>`;

    container.innerHTML = `
      <article class="card">
        ${archivedBanner}
        ${nonPublicBanner}

        <div style="display:flex; justify-content:space-between; gap:1rem; align-items:flex-start;">
          <div>
            <div style="display:flex; gap:0.5rem; flex-wrap:wrap; margin-bottom:0.65rem;">
              ${idea.is_featured ? '<span class="badge badge-featured">⭐ Staff Pick</span>' : ''}
              ${categoryBadge(idea.category)}
              ${statusBadge(idea.status)}
            </div>
            <h1 style="margin:0 0 0.5rem;">${escapeHtml(idea.title)}</h1>
          </div>

          <button id="detailVoteBtn"
                  class="vote-btn ${idea.has_voted ? 'voted' : ''}"
                  ${!canInteract ? 'disabled' : ''}>
            <span>▲</span>
            <span id="detailVoteCount">${idea.vote_count}</span>
          </button>
        </div>

        <div class="idea-meta" style="margin-bottom:1rem;">
          <span class="author-chip">
            ${avatarHtml(idea.author_username, idea.author_avatar)}
            ${escapeHtml(idea.author_username)}
          </span>
          <span>Published: ${formatDate(idea.published_at || idea.created_at)}</span>
        </div>

        <p style="white-space:pre-wrap; margin-bottom:0;">${escapeHtml(idea.description)}</p>
      </article>

      <section class="card" style="margin-top:1.25rem;">
        <h2 style="margin-top:0;">Discussion (${idea.comments.length})</h2>
        ${commentBoxHtml}
        <div style="margin-top:1rem;">${commentsHtml}</div>
      </section>
    `;

    // Voting handler
    const voteBtn = document.getElementById('detailVoteBtn');
    if (voteBtn && canInteract) {
      voteBtn.addEventListener('click', async () => {
        if (!currentUser) {
          toast('Please log in to vote.', 'error');
          setTimeout(() => (window.location.href = '/login.html'), 700);
          return;
        }
        const voted = voteBtn.classList.contains('voted');
        try {
          const data = await api(`/api/ideas/${idea.id}/vote`, {
            method: voted ? 'DELETE' : 'POST'
          });
          document.getElementById('detailVoteCount').textContent = data.vote_count;
          voteBtn.classList.toggle('voted', !!data.has_voted);
        } catch (err) {
          toast(err.message, 'error');
        }
      });
    }

    // Comment submit
    const form = document.getElementById('commentForm');
    if (form) {
      form.addEventListener('submit', async (e) => {
        e.preventDefault();
        const content = document.getElementById('commentInput').value.trim();
        if (!content) return;
        try {
          await api(`/api/ideas/${idea.id}/comments`, {
            method: 'POST',
            body: { content }
          });
          toast('Comment posted!', 'success');
          loadIdea();
        } catch (err) {
          toast(err.message, 'error');
        }
      });
    }

    // Delete comment
    container.querySelectorAll('.delete-comment-btn').forEach((btn) => {
      btn.addEventListener('click', async () => {
        if (!confirm('Delete this comment?')) return;
        try {
          await api(`/api/comments/${btn.dataset.id}`, { method: 'DELETE' });
          toast('Comment deleted.', 'success');
          loadIdea();
        } catch (err) {
          toast(err.message, 'error');
        }
      });
    });
  } catch (err) {
    container.innerHTML = `<div class="callout callout-danger">${escapeHtml(err.message)}</div>`;
  }
}

(async function init() {
  currentUser = await renderNav();
  loadIdea();
})();