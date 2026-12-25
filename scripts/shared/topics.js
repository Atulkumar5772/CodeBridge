import { displayDifficulty, normalizeStats } from './core.js';

export const TOPICS_START = '<!-- CODEBRIDGE:TOPICS:START -->';
export const TOPICS_END = '<!-- CODEBRIDGE:TOPICS:END -->';

export const DEFAULT_REPO_README = `# LeetCode Solutions

Accepted solutions synced automatically with **CodeBridge**.
`;

function numericPrefix(slug) {
  const match = String(slug).match(/^(\d+)/);
  return match ? Number(match[1]) : Number.MAX_SAFE_INTEGER;
}

function compareProblems(a, b) {
  return numericPrefix(a.slug) - numericPrefix(b.slug) || a.slug.localeCompare(b.slug);
}

/**
 * Turns the per-problem metadata stored in stats into a topic table block.
 */
export function renderTopicIndex(stats) {
  const normalized = normalizeStats(stats);
  const topics = new Map();

  for (const [slug, problem] of Object.entries(normalized.problems)) {
    const tags =
      Array.isArray(problem?.topics) && problem.topics.length > 0
        ? problem.topics
        : ['Uncategorized'];
    for (const rawTag of tags) {
      const topic = String(rawTag || '').trim() || 'Uncategorized';
      if (!topics.has(topic)) topics.set(topic, []);
      topics.get(topic).push({
        slug,
        title: problem?.title || slug,
        difficulty: problem?.difficulty || 'unknown',
        language: problem?.language || '—',
      });
    }
  }

  const sections = [...topics.keys()].sort((a, b) => a.localeCompare(b)).map(topic => {
    const rows = topics
      .get(topic)
      .sort(compareProblems)
      .map(
        row =>
          `| [${row.slug}](./${row.slug}) | ${displayDifficulty(row.difficulty)} | ${row.language} |`
      );
    return [
      `## ${topic}`,
      '',
      '| Problem | Difficulty | Language |',
      '| :--- | :--- | :--- |',
      ...rows,
    ].join('\n');
  });

  return [
    TOPICS_START,
    '## Topics',
    '',
    sections.length > 0 ? sections.join('\n\n') : '_No problems synced yet._',
    TOPICS_END,
  ].join('\n');
}

/**
 * Replaces the generated block in a repository README while preserving any
 * hand-written content outside the marker comments.
 */
export function mergeReadmeWithTopics(existingReadme, stats) {
  const block = renderTopicIndex(stats);
  const existing = String(existingReadme ?? '');

  const startIndex = existing.indexOf(TOPICS_START);
  const endIndex = existing.indexOf(TOPICS_END);

  if (startIndex !== -1 && endIndex !== -1 && endIndex > startIndex) {
    const before = existing.slice(0, startIndex);
    const after = existing.slice(endIndex + TOPICS_END.length);
    return `${before}${block}${after}`;
  }

  if (!existing.trim()) {
    return `${DEFAULT_REPO_README}\n${block}\n`;
  }

  return `${existing.trimEnd()}\n\n${block}\n`;
}
