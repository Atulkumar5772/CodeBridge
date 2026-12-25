import { decodeBase64Utf8, encodeBase64Utf8 } from './core.js';

const API_ROOT = 'https://api.github.com';

export class GitHubError extends Error {
  constructor(message, status = 0) {
    super(message);
    this.name = 'GitHubError';
    this.status = status;
  }
}

async function readError(res) {
  try {
    const data = await res.json();
    if (data && typeof data.message === 'string' && data.message.trim()) {
      return data.message.trim();
    }
  } catch {
    // Response did not contain JSON; fall back to the status line.
  }
  return res.statusText || `GitHub request failed (${res.status})`;
}

async function request(token, path, options = {}) {
  const headers = {
    Accept: 'application/vnd.github+json',
    ...(options.headers || {}),
  };
  if (token) headers.Authorization = `Bearer ${token}`;
  if (options.body && !headers['Content-Type']) {
    headers['Content-Type'] = 'application/json';
  }

  let res;
  try {
    res = await fetch(path.startsWith('http') ? path : `${API_ROOT}${path}`, {
      ...options,
      headers,
    });
  } catch {
    throw new GitHubError('Could not reach GitHub. Check your internet connection.', 0);
  }

  if (!res.ok) {
    throw new GitHubError(await readError(res), res.status);
  }
  return res;
}

export async function getViewer(token) {
  const res = await request(token, '/user');
  return res.json();
}

export async function listRepositories(token) {
  const res = await request(
    token,
    '/user/repos?per_page=100&sort=updated&affiliation=owner,collaborator'
  );
  return res.json();
}

export async function getRepository(token, fullName) {
  const [owner, name] = splitRepo(fullName);
  const res = await request(token, `/repos/${encodeURIComponent(owner)}/${encodeURIComponent(name)}`);
  return res.json();
}

export async function createRepository(token, { name, isPrivate = true, description = '' }) {
  const res = await request(token, '/user/repos', {
    method: 'POST',
    body: JSON.stringify({ name, private: isPrivate, auto_init: true, description }),
  });
  return res.json();
}

export async function fetchContent(token, repo, path) {
  const [owner, name] = splitRepo(repo);
  const encodedPath = String(path)
    .split('/')
    .map(encodeURIComponent)
    .join('/');
  let res;
  try {
    res = await request(
      token,
      `/repos/${encodeURIComponent(owner)}/${encodeURIComponent(name)}/contents/${encodedPath}`
    );
  } catch (error) {
    if (error instanceof GitHubError && error.status === 404) return null;
    throw error;
  }
  const data = await res.json();
  if (Array.isArray(data) || !data || typeof data !== 'object') {
    throw new GitHubError('Unexpected GitHub response for file contents.', 500);
  }
  return {
    sha: data.sha,
    text: decodeBase64Utf8(data.content || ''),
  };
}

export async function putContent(token, repo, path, text, message, sha) {
  const [owner, name] = splitRepo(repo);
  const encodedPath = String(path)
    .split('/')
    .map(encodeURIComponent)
    .join('/');
  const body = {
    message,
    content: encodeBase64Utf8(text),
  };
  if (sha) body.sha = sha;

  const res = await request(
    token,
    `/repos/${encodeURIComponent(owner)}/${encodeURIComponent(name)}/contents/${encodedPath}`,
    {
      method: 'PUT',
      body: JSON.stringify(body),
    }
  );
  const data = await res.json();
  return data.content?.sha || '';
}

export async function deleteContent(token, repo, path, message, sha) {
  const [owner, name] = splitRepo(repo);
  const encodedPath = String(path)
    .split('/')
    .map(encodeURIComponent)
    .join('/');
  await request(
    token,
    `/repos/${encodeURIComponent(owner)}/${encodeURIComponent(name)}/contents/${encodedPath}`,
    {
      method: 'DELETE',
      body: JSON.stringify({ message, sha }),
    }
  );
}

/**
 * Writes a file and retries once with a fresh SHA when the file already exists
 * or was updated concurrently.
 */
export async function writeFile(token, repo, path, text, message, sha) {
  try {
    return await putContent(token, repo, path, text, message, sha);
  } catch (error) {
    const retryable =
      error instanceof GitHubError && (error.status === 409 || error.status === 422);
    if (!retryable) throw error;

    const current = await fetchContent(token, repo, path);
    if (!current) throw error;
    return putContent(token, repo, path, text, message, current.sha);
  }
}

export function splitRepo(fullName) {
  const value = String(fullName ?? '').trim();
  const parts = value.split('/');
  if (parts.length !== 2 || !parts[0] || !parts[1]) {
    throw new GitHubError('Repository must use the owner/name format.', 400);
  }
  return parts;
}
