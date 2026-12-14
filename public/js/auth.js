// public/js/auth.js
(async function init() {
  const user = await renderNav(window.location.pathname);
  if (user) {
    window.location.href = '/';
    return;
  }

  const loginForm = document.getElementById('loginForm');
  if (loginForm) {
    loginForm.addEventListener('submit', async (e) => {
      e.preventDefault();
      try {
        const loggedIn = await api('/api/auth/login', {
          method: 'POST',
          body: {
            email: document.getElementById('email').value.trim(),
            password: document.getElementById('password').value
          }
        });
        toast('Logged in!', 'success');
        window.location.href = loggedIn.role === 'admin' ? '/admin.html' : '/';
      } catch (err) {
        toast(err.message, 'error');
      }
    });
  }

  const signupForm = document.getElementById('signupForm');
  if (signupForm) {
    signupForm.addEventListener('submit', async (e) => {
      e.preventDefault();
      const email = document.getElementById('email').value.trim();
      const password = document.getElementById('password').value;

      try {
        await api('/api/auth/signup', {
          method: 'POST',
          body: {
            full_name: document.getElementById('full_name').value.trim(),
            username: document.getElementById('username').value.trim(),
            email,
            password
          }
        });
        // Auto-login after signup for smooth §6 onboarding
        await api('/api/auth/login', { method: 'POST', body: { email, password } });
        toast('Account created! Welcome to IdeaHub.', 'success');
        window.location.href = '/profile.html';
      } catch (err) {
        toast(err.message, 'error');
      }
    });
  }
})();