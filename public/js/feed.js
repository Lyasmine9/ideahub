// public/js/feed.js
let currentUser = null;
let state = { search: '', category: '', sort: 'recent' };

async function loadFeed() {
  const list = document.getElementById('feedList');
  list.innerHTML = `<div class="skeleton"></div><div class="skeleton"></div>`;

  const params = new URLSearchParams();
  if (state.search) params.set('search', state.search);
  if (state.category) params.set('category', state.category);
  params.set('sort', state.sort);

  try {
    const ideas = await api(`/api/ideas?${params.toString()}`);

    if (!ideas.length) {
      list.innerHTML = `
        <div class="empty-state">
          <h3>No approved ideas match right now</h3>
          <p>Be the first to spark a new project, event, or improvement!</p>
          <a class="btn btn-primary" href="${currentUser ? '/propose.html' : '/signup.html'}">
            ${currentUser ? 'Propose an Idea' : 'Sign up to Propose'}
          </a>
        </div>
      `;
      return;
    }

    list.innerHTML = ideas.map((idea) => `
      <article class="idea-card ${idea.is_featured ? 'featured' : ''}">
        <button class="vote-btn ${idea.has_voted ? 'voted' : ''}"
                data-id="${idea.id}"
                data-voted="${idea.has_voted ? '1' : '0'}"
                title="Upvote this idea">
          <span>▲</span>
          <span class="vote-count">${idea.vote_count}</span>
        </button>

        <div class="idea-body">
          <h2 class="idea-title">
            <a href="/idea.html?id=${idea.id}">${escapeHtml(idea.title)}</a>
          </h2>
          <p class="idea-desc">${escapeHtml(idea.description)}</p>

          <div class="idea-meta">
            ${idea.is_featured ? '<span class="badge badge-featured">⭐ Staff Pick</span>' : ''}
            ${categoryBadge(idea.category)}
            <span class="author-chip">
              ${avatarHtml(idea.author_username, idea.author_avatar)}
              ${escapeHtml(idea.author_username)}
            </span>
            <span>📅 ${formatDate(idea.published_at || idea.created_at)}</span>
            <a href="/idea.html?id=${idea.id}">💬 ${idea.comment_count} comments</a>
          </div>
        </div>
      </article>
    `).join('');

    list.querySelectorAll('.vote-btn').forEach((btn) => {
      btn.addEventListener('click', () => handleVoteClick(btn));
    });
  } catch (err) {
    list.innerHTML = `<div class="callout callout-danger">${escapeHtml(err.message)}</div>`;
  }
}

async function handleVoteClick(btn) {
  if (!currentUser) {
    toast('Please log in to vote.', 'error');
    setTimeout(() => (window.location.href = '/login.html'), 700);
    return;
  }

  const id = btn.dataset.id;
  const wasVoted = btn.dataset.voted === '1';
  const countEl = btn.querySelector('.vote-count');
  const prevCount = Number(countEl.textContent);

  // Optimistic UI update
  btn.classList.toggle('voted', !wasVoted);
  btn.dataset.voted = wasVoted ? '0' : '1';
  countEl.textContent = wasVoted ? prevCount - 1 : prevCount + 1;

  try {
    const data = await api(`/api/ideas/${id}/vote`, {
      method: wasVoted ? 'DELETE' : 'POST'
    });
    countEl.textContent = data.vote_count;
    btn.classList.toggle('voted', !!data.has_voted);
    btn.dataset.voted = data.has_voted ? '1' : '0';
  } catch (err) {
    // Rollback on failure
    btn.classList.toggle('voted', wasVoted);
    btn.dataset.voted = wasVoted ? '1' : '0';
    countEl.textContent = prevCount;
    toast(err.message, 'error');
  }
}

(async function init() {
  currentUser = await renderNav('/');
  if (!currentUser) {
    const cta = document.getElementById('heroProposeBtn');
    cta.href = '/signup.html';
    cta.textContent = 'Join & Propose an Idea';
  }

  document.querySelectorAll('#categoryFilters .chip').forEach((chip) => {
    chip.addEventListener('click', () => {
      document.querySelectorAll('#categoryFilters .chip').forEach((c) => c.classList.remove('active'));
      chip.classList.add('active');
      state.category = chip.dataset.category;
      loadFeed();
    });
  });

  document.querySelectorAll('#sortButtons .chip').forEach((chip) => {
    chip.addEventListener('click', () => {
      document.querySelectorAll('#sortButtons .chip').forEach((c) => c.classList.remove('active'));
      chip.classList.add('active');
      state.sort = chip.dataset.sort;
      loadFeed();
    });
  });

  let timer;
  document.getElementById('searchInput').addEventListener('input', (e) => {
    clearTimeout(timer);
    timer = setTimeout(() => {
      state.search = e.target.value.trim();
      loadFeed();
    }, 250);
  });

  loadFeed();
})();