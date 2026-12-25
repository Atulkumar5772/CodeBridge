/**
 * Shared pure helpers used by the extension pages, the sync engine and the tests.
 */

export const STATS_SCHEMA = 'codebridge.stats.v1';

export const LANGUAGE_EXTENSIONS = Object.freeze({
  c: '.c',
  'c++': '.cpp',
  cpp: '.cpp',
  'c#': '.cs',
  csharp: '.cs',
  dart: '.dart',
  elixir: '.ex',
  erlang: '.erl',
  go: '.go',
  golang: '.go',
  java: '.java',
  javascript: '.js',
  js: '.js',
  kotlin: '.kt',
  mysql: '.sql',
  'ms sql server': '.sql',
  mssql: '.sql',
  oracle: '.sql',
  pandas: '.py',
  php: '.php',
  python: '.py',
  python3: '.py',
  'python 3': '.py',
  racket: '.rkt',
  ruby: '.rb',
  rust: '.rs',
  scala: '.scala',
  swift: '.swift',
  typescript: '.ts',
  ts: '.ts',
});

const CANONICAL_LANGUAGE_NAMES = Object.freeze({
  cpp: 'C++',
  'c++': 'C++',
  csharp: 'C#',
  'c#': 'C#',
  golang: 'Go',
  go: 'Go',
  javascript: 'JavaScript',
  typescript: 'TypeScript',
  python3: 'Python3',
  python: 'Python',
  mysql: 'MySQL',
  mssql: 'MS SQL Server',
  'ms sql server': 'MS SQL Server',
  oracle: 'Oracle',
  pandas: 'Pandas',
});

const MARKDOWN_LANGUAGE_TAGS = Object.freeze({
  c: 'c',
  'c++': 'cpp',
  cpp: 'cpp',
  'c#': 'csharp',
  csharp: 'csharp',
  dart: 'dart',
  elixir: 'elixir',
  erlang: 'erlang',
  go: 'go',
  golang: 'go',
  java: 'java',
  javascript: 'javascript',
  js: 'javascript',
  kotlin: 'kotlin',
  mysql: 'sql',
  'ms sql server': 'sql',
  mssql: 'sql',
  oracle: 'sql',
  pandas: 'python',
  php: 'php',
  python: 'python',
  python3: 'python',
  'python 3': 'python',
  racket: 'racket',
  ruby: 'ruby',
  rust: 'rust',
  scala: 'scala',
  swift: 'swift',
  typescript: 'typescript',
  ts: 'typescript',
});

export function emptyStats() {
  return { solved: 0, easy: 0, medium: 0, hard: 0, shas: {}, problems: {} };
}

export function normalizeDifficulty(value) {
  const normalized = String(value ?? '')
    .trim()
    .toLowerCase();
  if (normalized === 'easy' || normalized === 'medium' || normalized === 'hard') {
    return normalized;
  }
  return 'unknown';
}

export function displayDifficulty(value) {
  const normalized = normalizeDifficulty(value);
  if (normalized === 'unknown') return 'Unknown';
  return normalized.charAt(0).toUpperCase() + normalized.slice(1);
}

export function padProblemId(value) {
  const raw = String(value ?? '').trim();
  if (!raw) return '0000';
  const numeric = Number(raw);
  if (Number.isFinite(numeric) && numeric >= 0 && Number.isInteger(numeric)) {
    return String(numeric).padStart(4, '0');
  }
  return raw.padStart(4, '0');
}

export function slugify(value) {
  return String(value ?? '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/&/g, ' and ')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
}

export function problemFolder(number, titleSlug) {
  const slug = slugify(titleSlug) || 'unknown-problem';
  return `${padProblemId(number)}-${slug}`;
}

export function languageDisplayName(verboseName, rawName) {
  const verbose = String(verboseName ?? '').trim();
  const raw = String(rawName ?? '').trim();
  if (verbose) return verbose;
  return CANONICAL_LANGUAGE_NAMES[raw.toLowerCase()] || raw || 'Unknown';
}

export function extensionForLanguage(...names) {
  for (const name of names) {
    const key = String(name ?? '')
      .trim()
      .toLowerCase();
    if (key && LANGUAGE_EXTENSIONS[key]) {
      return LANGUAGE_EXTENSIONS[key];
    }
  }
  return null;
}

export function markdownLanguageTag(languageName) {
  const key = String(languageName ?? '')
    .trim()
    .toLowerCase();
  return MARKDOWN_LANGUAGE_TAGS[key] || key.replace(/[^a-z0-9+#-]/g, '') || 'text';
}

export function formatPercent(value) {
  const numeric = Number(value);
  if (!Number.isFinite(numeric)) return '0';
  return String(Math.round((numeric + Number.EPSILON) * 100) / 100);
}

export function encodeBase64Utf8(text) {
  const bytes = new TextEncoder().encode(String(text ?? ''));
  const chunkSize = 0x8000;
  let binary = '';
  for (let offset = 0; offset < bytes.length; offset += chunkSize) {
    const chunk = bytes.subarray(offset, offset + chunkSize);
    binary += String.fromCharCode(...chunk);
  }
  return btoa(binary);
}

export function decodeBase64Utf8(encoded) {
  const clean = String(encoded ?? '').replace(/\s+/g, '');
  if (!clean) return '';
  const binary = atob(clean);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i += 1) {
    bytes[i] = binary.charCodeAt(i);
  }
  return new TextDecoder().decode(bytes);
}

export function recalculateStats(stats) {
  const problems =
    stats?.problems && typeof stats.problems === 'object' && !Array.isArray(stats.problems)
      ? { ...stats.problems }
      : {};
  const shas =
    stats?.shas && typeof stats.shas === 'object' && !Array.isArray(stats.shas)
      ? { ...stats.shas }
      : {};

  const counts = { easy: 0, medium: 0, hard: 0 };
  for (const problem of Object.values(problems)) {
    const difficulty = normalizeDifficulty(problem?.difficulty);
    if (difficulty in counts) counts[difficulty] += 1;
  }

  return {
    solved: counts.easy + counts.medium + counts.hard,
    easy: counts.easy,
    medium: counts.medium,
    hard: counts.hard,
    shas,
    problems,
  };
}

export function normalizeStats(raw) {
  if (!raw || typeof raw !== 'object') return emptyStats();
  return recalculateStats(raw);
}

export function mergeStats(left, right) {
  const a = left && typeof left === 'object' ? left : {};
  const b = right && typeof right === 'object' ? right : {};
  const problems = { ...(a.problems || {}), ...(b.problems || {}) };
  const shas = { ...(a.shas || {}), ...(b.shas || {}) };
  return recalculateStats({ problems, shas });
}

export function parseStatsDocument(text) {
  if (!text || typeof text !== 'string') return emptyStats();
  try {
    const parsed = JSON.parse(text);
    if (!parsed || typeof parsed !== 'object') return emptyStats();
    const candidate = parsed.problems ? parsed : parsed.leetcode || parsed.data || parsed;
    return normalizeStats(candidate);
  } catch {
    return emptyStats();
  }
}

export function buildStatsDocument(stats, updatedAt = new Date().toISOString()) {
  const normalized = normalizeStats(stats);
  const document = {
    schema: STATS_SCHEMA,
    updatedAt,
    solved: normalized.solved,
    easy: normalized.easy,
    medium: normalized.medium,
    hard: normalized.hard,
    problems: normalized.problems,
  };
  return `${JSON.stringify(document, null, 2)}\n`;
}

function safeFence(code) {
  const runs = String(code ?? '').match(/`+/g) || [];
  const longest = runs.reduce((max, run) => Math.max(max, run.length), 0);
  return '`'.repeat(Math.max(3, longest + 1));
}

export function buildProblemReadme({
  number,
  title,
  slug,
  url,
  difficulty,
  language,
  runtime,
  memory,
  runtimePercentile,
  memoryPercentile,
  content,
  code,
}) {
  const label = `${number ? `${number}. ` : ''}${title || 'Unknown problem'}`;
  const problemUrl = url || `https://leetcode.com/problems/${slug || ''}/`;
  const fence = safeFence(code);
  const lines = [
    `# ${label}`,
    '',
    `**Difficulty:** ${displayDifficulty(difficulty)}  `,
    `**Language:** ${language || 'Unknown'}  `,
  ];

  if (runtime) {
    lines.push(`**Runtime:** ${runtime} (beats ${formatPercent(runtimePercentile)}%)  `);
  }
  if (memory) {
    lines.push(`**Memory:** ${memory} (beats ${formatPercent(memoryPercentile)}%)  `);
  }

  lines.push(
    `**Problem:** [${slug || problemUrl}](${problemUrl})`,
    '',
    '---',
    '',
    content || '_Problem statement unavailable._',
    '',
    '---',
    '',
    '## Solution',
    '',
    `${fence}${markdownLanguageTag(language)}`,
    String(code ?? '').replace(/\s+$/, ''),
    fence,
    ''
  );

  return lines.join('\n');
}

export function buildNotesMarkdown(notes) {
  return `# Notes\n\n${String(notes ?? '').trim()}\n`;
}
