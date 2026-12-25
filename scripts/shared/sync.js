import {
  buildNotesMarkdown,
  buildProblemReadme,
  buildStatsDocument,
  extensionForLanguage,
  formatPercent,
  languageDisplayName,
  mergeStats,
  normalizeDifficulty,
  normalizeStats,
  parseStatsDocument,
  problemFolder,
  recalculateStats,
} from './core.js';
import {
  deleteContent,
  fetchContent,
  GitHubError,
  putContent,
  writeFile,
} from './github.js';
import { mergeReadmeWithTopics } from './topics.js';

function requireString(value, label) {
  if (typeof value !== 'string' || !value.trim()) {
    throw new Error(`Missing submission ${label}.`);
  }
  return value.trim();
}

function updateSha(stats, path, sha) {
  if (sha) stats.shas[path] = sha;
}

async function pushStats(token, repo, localStats) {
  let lastError;
  for (let attempt = 0; attempt < 2; attempt += 1) {
    const current = await fetchContent(token, repo, 'stats.json');
    const remote = current ? parseStatsDocument(current.text) : null;
    const localSnapshot = {
      problems: localStats.problems,
      shas: localStats.shas,
    };
    const merged = remote
      ? mergeStats(remote, localSnapshot)
      : normalizeStats(localSnapshot);

    try {
      const newSha = await putContent(
        token,
        repo,
        'stats.json',
        buildStatsDocument(merged),
        'chore: update CodeBridge stats',
        current?.sha
      );
      updateSha(merged, 'stats.json', newSha);
      return merged;
    } catch (error) {
      lastError = error;
      const conflict = error instanceof GitHubError && (error.status === 409 || error.status === 422);
      if (!conflict || attempt === 1) throw error;
    }
  }
  throw lastError || new Error('Could not update stats.json.');
}

export async function pullStatsFromRepo(token, repo) {
  const file = await fetchContent(token, repo, 'stats.json');
  if (!file) return normalizeStats(null);
  return parseStatsDocument(file.text);
}

export async function syncSubmission({ token, repo, stats: storedStats, payload }) {
  if (!token) throw new Error('Connect a GitHub token first.');
  if (!repo) throw new Error('Link a GitHub repository first.');
  if (!payload || typeof payload !== 'object') throw new Error('Invalid submission payload.');

  const problem = payload.problem || {};
  const rawLanguage = payload.language || {};
  const performance = payload.performance || {};

  const number = String(problem.number ?? '').trim();
  const title = requireString(problem.title, 'title');
  const slug = requireString(problem.slug, 'slug');
  const code = requireString(payload.code, 'code');
  const languageName = languageDisplayName(rawLanguage.verboseName, rawLanguage.name);
  const extension =
    extensionForLanguage(rawLanguage.verboseName, rawLanguage.name, languageName) ||
    extensionForLanguage(rawLanguage.extension);

  if (!extension) {
    throw new Error(`Language "${languageName}" is not supported yet.`);
  }

  const folder = problemFolder(number, slug);
  const existing = storedStats?.problems?.[folder] || null;
  const isNewProblem = !existing;
  const difficulty = normalizeDifficulty(problem.difficulty);
  const topics = Array.isArray(problem.topics)
    ? problem.topics.map(topic => String(topic || '').trim()).filter(Boolean)
    : [];
  const problemUrl = String(problem.url || `https://leetcode.com/problems/${slug}/`).trim();

  const codePath = `${folder}/${folder}${extension}`;
  const readmePath = `${folder}/README.md`;
  const notesPath = `${folder}/NOTES.md`;

  let nextStats = normalizeStats(storedStats);
  nextStats.problems[folder] = {
    number,
    title,
    slug,
    difficulty,
    language: languageName,
    topics,
    file: codePath,
    url: problemUrl,
  };
  nextStats = recalculateStats(nextStats);

  const readmeText = buildProblemReadme({
    number,
    title,
    slug,
    url: problemUrl,
    difficulty,
    language: languageName,
    runtime: performance.runtime || '',
    memory: performance.memory || '',
    runtimePercentile: performance.runtimePercentile,
    memoryPercentile: performance.memoryPercentile,
    content: problem.content || '',
    code,
  });

  const verb = isNewProblem ? 'add' : 'refresh';
  const problemReadmeSha = await writeFile(
    token,
    repo,
    readmePath,
    readmeText,
    `docs(${folder}): ${verb} problem details`,
    nextStats.shas[readmePath]
  );
  updateSha(nextStats, readmePath, problemReadmeSha);

  const codeSha = await writeFile(
    token,
    repo,
    codePath,
    `${code.replace(/\s+$/, '')}\n`,
    `${isNewProblem ? 'feat' : 'fix'}(${folder}): ${verb} ${languageName} solution`,
    nextStats.shas[codePath]
  );
  updateSha(nextStats, codePath, codeSha);

  const notes = String(payload.notes ?? '').trim();
  if (notes) {
    const notesSha = await writeFile(
      token,
      repo,
      notesPath,
      buildNotesMarkdown(notes),
      `docs(${folder}): save submission notes`,
      nextStats.shas[notesPath]
    );
    updateSha(nextStats, notesPath, notesSha);
  }

  if (existing?.file && existing.file !== codePath) {
    let oldSha = nextStats.shas[existing.file];
    if (!oldSha) {
      const oldFile = await fetchContent(token, repo, existing.file).catch(() => null);
      oldSha = oldFile?.sha || '';
    }
    if (oldSha) {
      await deleteContent(
        token,
        repo,
        existing.file,
        `chore(${folder}): remove superseded ${existing.language || 'old'} solution`,
        oldSha
      ).catch(() => {});
    }
    delete nextStats.shas[existing.file];
  }

  const currentReadme = await fetchContent(token, repo, 'README.md');
  const nextRootReadme = mergeReadmeWithTopics(currentReadme?.text || '', nextStats);
  const rootReadmeSha = await writeFile(
    token,
    repo,
    'README.md',
    nextRootReadme,
    'docs: update CodeBridge topic index',
    currentReadme?.sha || nextStats.shas['README.md']
  );
  updateSha(nextStats, 'README.md', rootReadmeSha);

  nextStats = await pushStats(token, repo, nextStats);

  return {
    stats: nextStats,
    result: {
      folder,
      title,
      language: languageName,
      difficulty,
      created: isNewProblem,
      topics,
      runtime: performance.runtime || '',
      memory: performance.memory || '',
      runtimePercentile: formatPercent(performance.runtimePercentile),
      memoryPercentile: formatPercent(performance.memoryPercentile),
    },
  };
}
