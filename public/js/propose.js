// public/js/propose.js
const DRAFT_KEY = 'ideahub_propose_draft';

(async function init() {
  const user = await renderNav('/propose.html');
  if (!user) {
    window.location.href = '/login.html';
    return;
  }

  const titleEl = document.getElementById('title');
  const descEl = document.getElementById('description');
  const catInput = document.getElementById('category');
  const counterEl = document.getElementById('titleCounter');

  function selectCategory(val) {
    catInput.value = val;
    document.querySelectorAll('#categoryCards .cat-card').forEach((card) => {
      card.classList.toggle('selected', card.dataset.val === val);
    });
  }

  // Restore saved draft if present
  try {
    const draft = JSON.parse(localStorage.getItem(DRAFT_KEY) || 'null');
    if (draft) {
      if (draft.title) titleEl.value = draft.title;
      if (draft.description) descEl.value = draft.description;
      if (draft.category) selectCategory(draft.category);
    }
  } catch {}

  const updateMeta = () => {
    counterEl.textContent = `(${titleEl.value.length}/100)`;
    localStorage.setItem(DRAFT_KEY, JSON.stringify({
      title: titleEl.value,
      description: descEl.value,
      category: catInput.value
    }));
  };
  updateMeta();

  document.querySelectorAll('#categoryCards .cat-card').forEach((card) => {
    card.addEventListener('click', () => {
      selectCategory(card.dataset.val);
      updateMeta();
    });
  });

  titleEl.addEventListener('input', updateMeta);
  descEl.addEventListener('input', updateMeta);

  document.getElementById('proposeForm').addEventListener('submit', async (e) => {
    e.preventDefault();
    try {
      await api('/api/ideas', {
        method: 'POST',
        body: {
          title: titleEl.value.trim(),
          description: descEl.value.trim(),
          category: catInput.value
        }
      });
      localStorage.removeItem(DRAFT_KEY);
      toast('Idea submitted for review!', 'success');
      window.location.href = '/my-ideas.html';
    } catch (err) {
      toast(err.message, 'error');
    }
  });
})();