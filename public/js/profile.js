// public/js/profile.js
function updateAvatarPreview(username, avatarUrl) {
  document.getElementById('avatarPreview').innerHTML = avatarHtml(username, avatarUrl || null, true);
}

(async function init() {
  const user = await renderNav('/profile.html');
  if (!user) {
    window.location.href = '/login.html';
    return;
  }

  try {
    const [profile, myIdeas] = await Promise.all([
      api('/api/auth/profile'),
      api('/api/ideas/mine')
    ]);

    document.getElementById('profileHeading').textContent = profile.full_name || profile.username;
    document.getElementById('profileRole').textContent = `Role: ${profile.role} · Member since ${formatDate(profile.created_at)}`;
    document.getElementById('full_name').value = profile.full_name || '';
    document.getElementById('username').value = profile.username || '';
    document.getElementById('bio').value = profile.bio || '';
    document.getElementById('avatar_url').value = profile.avatar_url || '';
    updateAvatarPreview(profile.username, profile.avatar_url);

    // §6 Member onboarding checklist
    const hasBio = !!(profile.bio && profile.bio.trim());
    const hasIdea = myIdeas.length > 0;
    const checklist = document.getElementById('checklistItems');
    document.getElementById('onboardingCard').style.display = 'block';
    checklist.innerHTML = `
      <div>✅ Create your account</div>
      <div>${hasBio ? '✅' : '⬜'} Set up your profile bio</div>
      <div>✅ <a href="/">Explore the public feed</a></div>
      <div>${hasIdea ? '✅' : '⬜'} <a href="/propose.html">Propose your first idea</a></div>
    `;

    document.getElementById('avatar_url').addEventListener('input', (e) => {
      updateAvatarPreview(document.getElementById('username').value, e.target.value.trim());
    });

    document.getElementById('profileForm').addEventListener('submit', async (e) => {
      e.preventDefault();
      try {
        const updated = await api('/api/auth/profile', {
          method: 'PATCH',
          body: {
            full_name: document.getElementById('full_name').value.trim(),
            username: document.getElementById('username').value.trim(),
            bio: document.getElementById('bio').value.trim(),
            avatar_url: document.getElementById('avatar_url').value.trim() || null
          }
        });
        toast('Profile updated!', 'success');
        document.getElementById('profileHeading').textContent = updated.full_name || updated.username;
        updateAvatarPreview(updated.username, updated.avatar_url);
        renderNav('/profile.html');
      } catch (err) {
        toast(err.message, 'error');
      }
    });
  } catch (err) {
    toast(err.message, 'error');
  }
})();