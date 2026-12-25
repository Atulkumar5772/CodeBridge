import { emptyStats, normalizeStats } from './shared/core.js';
import {
  createRepository,
  getRepository,
  getViewer,
  listRepositories,
} from './shared/github.js';
import {
  extensionApi as api,
  getLocal,
  removeLocal,
  setLocal,
  STORAGE_KEYS,
} from './shared/storage.js';
import { pullStatsFromRepo, syncSubmission } from './shared/sync.js';

function publicState(data) {
  const stats = normalizeStats(data[STORAGE_KEYS.STATS]);
  return {
    connected: Boolean(data[STORAGE_KEYS.TOKEN]),
    login: data[STORAGE_KEYS.LOGIN] || '',
    repo: data[STORAGE_KEYS.REPO] || '',
    stats,
  };
}

async function readPublicState() {
  const data = await getLocal([
    STORAGE_KEYS.TOKEN,
    STORAGE_KEYS.LOGIN,
    STORAGE_KEYS.REPO,
    STORAGE_KEYS.STATS,
  ]);
  return publicState(data);
}

async function readPrivateState() {
  const data = await getLocal([
    STORAGE_KEYS.TOKEN,
    STORAGE_KEYS.LOGIN,
    STORAGE_KEYS.REPO,
    STORAGE_KEYS.STATS,
  ]);
  return {
    token: data[STORAGE_KEYS.TOKEN] || '',
    login: data[STORAGE_KEYS.LOGIN] || '',
    repo: data[STORAGE_KEYS.REPO] || '',
    stats: normalizeStats(data[STORAGE_KEYS.STATS]),
  };
}

async function handleConnect(message) {
  const token = String(message.token ?? '').trim();
  if (!token) throw new Error('Paste a GitHub token first.');

  const user = await getViewer(token);
  await setLocal({
    [STORAGE_KEYS.TOKEN]: token,
    [STORAGE_KEYS.LOGIN]: user.login || '',
  });
  return { state: await readPublicState() };
}

async function handleDisconnect() {
  await removeLocal([
    STORAGE_KEYS.TOKEN,
    STORAGE_KEYS.LOGIN,
    STORAGE_KEYS.REPO,
    STORAGE_KEYS.STATS,
  ]);
  return { state: await readPublicState() };
}

async function handleListRepos() {
  const { token } = await readPrivateState();
  if (!token) throw new Error('Connect GitHub first.');
  const repos = await listRepositories(token);
  return {
    repos: (Array.isArray(repos) ? repos : []).map(repo => ({
      fullName: repo.full_name,
      private: Boolean(repo.private),
      htmlUrl: repo.html_url,
      description: repo.description || '',
      updatedAt: repo.updated_at || '',
    })),
  };
}

async function handleCreateRepo(message) {
  const { token, login } = await readPrivateState();
  if (!token) throw new Error('Connect GitHub first.');
  const name = String(message.name ?? '').trim();
  if (!name) throw new Error('Enter a repository name.');
  if (!/^[A-Za-z0-9._-]+$/.test(name)) {
    throw new Error('Repository names may contain letters, numbers, dots, hyphens and underscores.');
  }

  const repo = await createRepository(token, {
    name,
    isPrivate: message.isPrivate !== false,
    description: 'LeetCode solutions synced with CodeBridge',
  });

  await setLocal({
    [STORAGE_KEYS.REPO]: repo.full_name,
    [STORAGE_KEYS.STATS]: emptyStats(),
    ...(login ? {} : { [STORAGE_KEYS.LOGIN]: repo.owner?.login || '' }),
  });
  return { state: await readPublicState() };
}

async function handleLinkRepo(message) {
  const { token } = await readPrivateState();
  if (!token) throw new Error('Connect GitHub first.');
  const fullName = String(message.fullName ?? '').trim();
  if (!fullName) throw new Error('Choose or enter a repository.');

  const repo = await getRepository(token, fullName);
  const stats = await pullStatsFromRepo(token, repo.full_name);
  await setLocal({
    [STORAGE_KEYS.REPO]: repo.full_name,
    [STORAGE_KEYS.STATS]: stats,
  });
  return { state: await readPublicState() };
}

async function handleUnlinkRepo() {
  await removeLocal([STORAGE_KEYS.REPO, STORAGE_KEYS.STATS]);
  return { state: await readPublicState() };
}

async function handleRefreshRepo() {
  const { token, repo } = await readPrivateState();
  if (!token) throw new Error('Connect GitHub first.');
  if (!repo) throw new Error('No repository is linked.');
  const metadata = await getRepository(token, repo);
  const stats = await pullStatsFromRepo(token, metadata.full_name);
  await setLocal({
    [STORAGE_KEYS.REPO]: metadata.full_name,
    [STORAGE_KEYS.STATS]: stats,
  });
  return { state: await readPublicState() };
}

async function handleSyncSubmission(message) {
  const { token, repo, stats } = await readPrivateState();
  if (!token) throw new Error('Connect CodeBridge to GitHub before syncing.');
  if (!repo) throw new Error('Link a GitHub repository in the CodeBridge dashboard first.');

  const { stats: nextStats, result } = await syncSubmission({
    token,
    repo,
    stats,
    payload: message.payload,
  });
  await setLocal({ [STORAGE_KEYS.STATS]: nextStats });
  return {
    result,
    state: await readPublicState(),
  };
}

async function routeMessage(message) {
  switch (message.type) {
    case 'CB_GET_STATE':
      return { state: await readPublicState() };
    case 'CB_CONNECT':
      return handleConnect(message);
    case 'CB_DISCONNECT':
      return handleDisconnect();
    case 'CB_LIST_REPOS':
      return handleListRepos();
    case 'CB_CREATE_REPO':
      return handleCreateRepo(message);
    case 'CB_LINK_REPO':
      return handleLinkRepo(message);
    case 'CB_UNLINK_REPO':
      return handleUnlinkRepo();
    case 'CB_REFRESH_REPO':
      return handleRefreshRepo();
    case 'CB_SYNC_SUBMISSION':
      return handleSyncSubmission(message);
    default:
      throw new Error('Unknown CodeBridge action.');
  }
}

api.runtime.onMessage.addListener((message, _sender, sendResponse) => {
  if (!message || typeof message.type !== 'string' || !message.type.startsWith('CB_')) {
    return false;
  }

  routeMessage(message)
    .then(data => sendResponse({ ok: true, ...data }))
    .catch(error => {
      sendResponse({
        ok: false,
        error: error?.message || 'Something went wrong. Please try again.',
      });
    });
  return true;
});
