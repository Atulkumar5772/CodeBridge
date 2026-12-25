import { extensionUrl, openTab, sendMessage } from './shared/storage.js';

const views = ['view-loading', 'view-auth', 'view-unlinked', 'view-ready'];

function byId(id) {
  return document.getElementById(id);
}

function showView(id) {
  for (const view of views) {
    const element = byId(view);
    if (element) element.hidden = view !== id;
  }
}

function setAuthError(message) {
  const error = byId('auth-error');
  if (!error) return;
  if (!message) {
    error.hidden = true;
    error.textContent = '';
    return;
  }
  error.textContent = message;
  error.hidden = false;
}

function renderState(state) {
  if (!state.connected) {
    showView('view-auth');
    return;
  }

  if (!state.repo) {
    byId('login-name').textContent = state.login || 'GitHub account';
    showView('view-unlinked');
    return;
  }

  const stats = state.stats || {};
  const repoLink = byId('repo-link');
  repoLink.textContent = state.repo;
  repoLink.href = `https://github.com/${state.repo}`;

  byId('stat-solved').textContent = stats.solved ?? 0;
  byId('stat-easy').textContent = stats.easy ?? 0;
  byId('stat-medium').textContent = stats.medium ?? 0;
  byId('stat-hard').textContent = stats.hard ?? 0;
  showView('view-ready');
}

async function loadState() {
  showView('view-loading');
  try {
    const response = await sendMessage({ type: 'CB_GET_STATE' });
    if (!response?.ok) throw new Error(response?.error || 'Could not read extension state.');
    renderState(response.state);
  } catch (error) {
    setAuthError(error?.message || 'Could not load CodeBridge.');
    showView('view-auth');
  }
}

async function connect() {
  const input = byId('token-input');
  const button = byId('connect-btn');
  const token = input.value.trim();
  setAuthError('');

  if (!token) {
    setAuthError('Paste your GitHub token first.');
    input.focus();
    return;
  }

  const originalLabel = button.textContent;
  button.disabled = true;
  button.textContent = 'Connecting…';
  try {
    const response = await sendMessage({ type: 'CB_CONNECT', token });
    if (!response?.ok) throw new Error(response?.error || 'Could not connect GitHub.');
    input.value = '';
    renderState(response.state);
  } catch (error) {
    setAuthError(error?.message || 'Could not connect GitHub.');
  } finally {
    button.disabled = false;
    button.textContent = originalLabel;
  }
}

byId('connect-btn').addEventListener('click', connect);
byId('token-input').addEventListener('keydown', event => {
  if (event.key === 'Enter') connect();
});
byId('open-dashboard').addEventListener('click', () => openTab(extensionUrl('dashboard.html')));
byId('open-dashboard-unlinked').addEventListener('click', () =>
  openTab(extensionUrl('dashboard.html'))
);

loadState();
