import { displayDifficulty } from './shared/core.js';
import { sendMessage } from './shared/storage.js';

let state = null;
let reposLoaded = false;
let bannerTimer = null;

function byId(id) {
  return document.getElementById(id);
}

function setBanner(message, tone = 'info') {
  const banner = byId('message-banner');
  clearTimeout(bannerTimer);
  if (!message) {
    banner.hidden = true;
    banner.textContent = '';
    return;
  }
  banner.textContent = message;
  banner.className = `banner ${tone}`;
  banner.hidden = false;
  if (tone === 'success') {
    bannerTimer = setTimeout(() => {
      banner.hidden = true;
    }, 5000);
  }
}

function setBusy(button, busy, busyLabel) {
  if (!button) return;
  if (busy) {
    button.dataset.label = button.textContent;
    button.textContent = busyLabel || 'Working…';
    button.disabled = true;
  } else {
    button.textContent = button.dataset.label || button.textContent;
    button.disabled = false;
  }
}

function showOnly(id) {
  for (const view of ['view-loading', 'view-auth', 'view-app']) {
    const element = byId(view);
    if (element) element.hidden = view !== id;
  }
}

function updateHeader(nextState) {
  const pill = byId('status-pill');
  const dot = pill.querySelector('.dot');
  const label = pill.querySelector('.status-label');
  const disconnect = byId('disconnect-btn');

  if (nextState.connected) {
    dot.className = 'dot dot-ok';
    label.textContent = nextState.login ? `Connected as ${nextState.login}` : 'GitHub connected';
    disconnect.hidden = false;
  } else {
    dot.className = 'dot dot-muted';
    label.textContent = 'Not connected';
    disconnect.hidden = true;
  }
}

function renderProblems(stats, repo) {
  const list = byId('problems-list');
  const empty = byId('problems-empty');
  list.replaceChildren();

  const entries = Object.entries(stats.problems || {}).sort((a, b) => {
    const num = value => {
      const match = String(value).match(/^(\d+)/);
      return match ? Number(match[1]) : Number.MAX_SAFE_INTEGER;
    };
    return num(a[0]) - num(b[0]) || a[0].localeCompare(b[0]);
  });

  if (entries.length === 0) {
    empty.hidden = false;
    return;
  }
  empty.hidden = true;

  for (const [folder, problem] of entries) {
    const row = document.createElement('div');
    row.className = 'problem-row';

    const main = document.createElement('div');
    main.className = 'problem-main';

    const title = document.createElement('a');
    title.className = 'problem-title';
    title.textContent = `${problem.number ? `${problem.number}. ` : ''}${problem.title || folder}`;
    if (problem.url) {
      title.href = problem.url;
      title.target = '_blank';
      title.rel = 'noopener';
    } else {
      title.href = `https://github.com/${repo}`;
      title.target = '_blank';
      title.rel = 'noopener';
    }
    main.appendChild(title);

    const meta = document.createElement('p');
    meta.className = 'problem-meta';
    meta.textContent = folder;
    main.appendChild(meta);

    const tags = document.createElement('div');
    tags.className = 'tags';
    for (const topic of problem.topics || []) {
      const chip = document.createElement('span');
      chip.className = 'tag';
      chip.textContent = topic;
      tags.appendChild(chip);
    }
    if (tags.childElementCount === 0) {
      const chip = document.createElement('span');
      chip.className = 'tag';
      chip.textContent = 'Uncategorized';
      tags.appendChild(chip);
    }

    const side = document.createElement('div');
    side.className = 'problem-side';

    const difficulty = document.createElement('span');
    const level = String(problem.difficulty || 'unknown').toLowerCase();
    difficulty.className = `badge badge-${level}`;
    difficulty.textContent = displayDifficulty(level);
    side.appendChild(difficulty);

    const language = document.createElement('span');
    language.className = 'language-pill';
    language.textContent = problem.language || '—';
    side.appendChild(language);

    row.append(main, tags, side);
    list.appendChild(row);
  }
}

function renderRepoSection(nextState) {
  const stats = nextState.stats || {};
  const repoPath = nextState.repo;
  const repoLink = byId('repo-name-link');
  repoLink.textContent = repoPath;
  repoLink.href = `https://github.com/${repoPath}`;

  byId('dash-solved').textContent = stats.solved ?? 0;
  byId('dash-easy').textContent = stats.easy ?? 0;
  byId('dash-medium').textContent = stats.medium ?? 0;
  byId('dash-hard').textContent = stats.hard ?? 0;

  const solved = Math.max(1, stats.solved || 0);
  byId('bar-easy').style.width = `${((stats.easy || 0) / solved) * 100}%`;
  byId('bar-medium').style.width = `${((stats.medium || 0) / solved) * 100}%`;
  byId('bar-hard').style.width = `${((stats.hard || 0) / solved) * 100}%`;

  renderProblems(stats, repoPath);
}

function render(nextState) {
  state = nextState;
  updateHeader(nextState);

  if (!nextState.connected) {
    showOnly('view-auth');
    return;
  }

  showOnly('view-app');
  if (nextState.repo) {
    byId('setup-section').hidden = true;
    byId('repo-section').hidden = false;
    renderRepoSection(nextState);
  } else {
    byId('repo-section').hidden = true;
    byId('setup-section').hidden = false;
    if (!reposLoaded) loadRepos();
  }
}

async function refreshState() {
  try {
    const response = await sendMessage({ type: 'CB_GET_STATE' });
    if (!response?.ok) throw new Error(response?.error || 'Could not read extension state.');
    render(response.state);
  } catch (error) {
    showOnly('view-auth');
    setBanner(error?.message || 'Could not load CodeBridge.', 'error');
  }
}

async function loadRepos() {
  const select = byId('repo-select');
  select.replaceChildren();
  const loading = document.createElement('option');
  loading.value = '';
  loading.textContent = 'Loading your repositories…';
  select.appendChild(loading);
  reposLoaded = true;

  try {
    const response = await sendMessage({ type: 'CB_LIST_REPOS' });
    if (!response?.ok) throw new Error(response?.error || 'Could not load repositories.');
    select.replaceChildren();

    const placeholder = document.createElement('option');
    placeholder.value = '';
    placeholder.textContent =
      response.repos.length > 0
        ? 'Select an existing repository'
        : 'No repositories found — type owner/repo below';
    select.appendChild(placeholder);

    for (const repo of response.repos) {
      const option = document.createElement('option');
      option.value = repo.fullName;
      option.textContent = `${repo.fullName}${repo.private ? ' · private' : ''}`;
      select.appendChild(option);
    }
  } catch (error) {
    reposLoaded = false;
    select.replaceChildren();
    const option = document.createElement('option');
    option.value = '';
    option.textContent = 'Could not load repositories — type owner/repo below';
    select.appendChild(option);
    setBanner(error?.message || 'Could not load repositories.', 'error');
  }
}

async function connectGitHub() {
  const input = byId('dash-token');
  const button = byId('dash-connect-btn');
  const errorEl = byId('dash-auth-error');
  const token = input.value.trim();
  errorEl.hidden = true;

  if (!token) {
    errorEl.textContent = 'Paste your GitHub token first.';
    errorEl.hidden = false;
    input.focus();
    return;
  }

  setBusy(button, true, 'Connecting…');
  try {
    const response = await sendMessage({ type: 'CB_CONNECT', token });
    if (!response?.ok) throw new Error(response?.error || 'Could not connect GitHub.');
    input.value = '';
    setBanner('GitHub connected. Choose a repository to finish setup.', 'success');
    await refreshState();
  } catch (error) {
    errorEl.textContent = error?.message || 'Could not connect GitHub.';
    errorEl.hidden = false;
  } finally {
    setBusy(button, false);
  }
}

async function createRepository() {
  const nameInput = byId('new-repo-name');
  const button = byId('create-repo-btn');
  const name = nameInput.value.trim();
  if (!name) {
    setBanner('Enter a name for the new repository.', 'error');
    nameInput.focus();
    return;
  }

  setBusy(button, true, 'Creating…');
  try {
    const response = await sendMessage({
      type: 'CB_CREATE_REPO',
      name,
      isPrivate: byId('new-repo-private').checked,
    });
    if (!response?.ok) throw new Error(response?.error || 'Could not create repository.');
    nameInput.value = '';
    setBanner(`Created and linked ${response.state.repo}.`, 'success');
    render(response.state);
  } catch (error) {
    setBanner(error?.message || 'Could not create repository.', 'error');
  } finally {
    setBusy(button, false);
  }
}

async function linkRepository() {
  const button = byId('link-repo-btn');
  const select = byId('repo-select');
  const manual = byId('repo-manual');
  const fullName = manual.value.trim() || select.value;
  if (!fullName) {
    setBanner('Choose a repository or type owner/repo.', 'error');
    manual.focus();
    return;
  }

  setBusy(button, true, 'Linking…');
  try {
    const response = await sendMessage({ type: 'CB_LINK_REPO', fullName });
    if (!response?.ok) throw new Error(response?.error || 'Could not link repository.');
    manual.value = '';
    setBanner(`Linked ${response.state.repo}.`, 'success');
    render(response.state);
  } catch (error) {
    setBanner(error?.message || 'Could not link repository.', 'error');
  } finally {
    setBusy(button, false);
  }
}

async function refreshRepository() {
  const button = byId('refresh-repo-btn');
  setBusy(button, true, 'Refreshing…');
  try {
    const response = await sendMessage({ type: 'CB_REFRESH_REPO' });
    if (!response?.ok) throw new Error(response?.error || 'Could not refresh repository.');
    setBanner('Stats refreshed from GitHub.', 'success');
    render(response.state);
  } catch (error) {
    setBanner(error?.message || 'Could not refresh repository.', 'error');
  } finally {
    setBusy(button, false);
  }
}

async function unlinkRepository() {
  const current = state?.repo;
  if (!current) return;
  if (!window.confirm(`Unlink ${current}? Local stats for this repository will be cleared.`)) {
    return;
  }
  try {
    const response = await sendMessage({ type: 'CB_UNLINK_REPO' });
    if (!response?.ok) throw new Error(response?.error || 'Could not unlink repository.');
    reposLoaded = false;
    setBanner('Repository unlinked. Choose another repository whenever you are ready.', 'success');
    render(response.state);
  } catch (error) {
    setBanner(error?.message || 'Could not unlink repository.', 'error');
  }
}

async function disconnectGitHub() {
  if (!window.confirm('Disconnect GitHub and remove the saved token from this browser?')) {
    return;
  }
  try {
    const response = await sendMessage({ type: 'CB_DISCONNECT' });
    if (!response?.ok) throw new Error(response?.error || 'Could not disconnect GitHub.');
    reposLoaded = false;
    setBanner('GitHub disconnected and local token removed.', 'success');
    render(response.state);
  } catch (error) {
    setBanner(error?.message || 'Could not disconnect GitHub.', 'error');
  }
}

byId('dash-connect-btn').addEventListener('click', connectGitHub);
byId('dash-token').addEventListener('keydown', event => {
  if (event.key === 'Enter') connectGitHub();
});
byId('create-form').addEventListener('submit', event => {
  event.preventDefault();
  createRepository();
});
byId('repo-select').addEventListener('change', event => {
  if (event.target.value) byId('repo-manual').value = event.target.value;
});
byId('link-repo-btn').addEventListener('click', linkRepository);
byId('repo-manual').addEventListener('keydown', event => {
  if (event.key === 'Enter') linkRepository();
});
byId('refresh-repo-btn').addEventListener('click', refreshRepository);
byId('unlink-repo-btn').addEventListener('click', unlinkRepository);
byId('disconnect-btn').addEventListener('click', disconnectGitHub);

refreshState();
