import {
  buildNotesMarkdown,
  buildProblemReadme,
  buildStatsDocument,
  decodeBase64Utf8,
  displayDifficulty,
  encodeBase64Utf8,
  extensionForLanguage,
  formatPercent,
  languageDisplayName,
  mergeStats,
  normalizeDifficulty,
  normalizeStats,
  padProblemId,
  parseStatsDocument,
  problemFolder,
  slugify,
} from '../scripts/shared/core.js';

describe('core helpers', () => {
  it('normalizes and displays difficulty values', () => {
    expect(normalizeDifficulty(' Easy ')).toBe('easy');
    expect(normalizeDifficulty('MEDIUM')).toBe('medium');
    expect(normalizeDifficulty('hard')).toBe('hard');
    expect(normalizeDifficulty('something else')).toBe('unknown');
    expect(displayDifficulty('medium')).toBe('Medium');
    expect(displayDifficulty(null)).toBe('Unknown');
  });

  it('builds zero-padded problem folder names', () => {
    expect(padProblemId('1')).toBe('0001');
    expect(padProblemId(42)).toBe('0042');
    expect(padProblemId('12345')).toBe('12345');
    expect(problemFolder('1', 'Two Sum')).toBe('0001-two-sum');
    expect(problemFolder(9, 'Palindrome Number')).toBe('0009-palindrome-number');
  });

  it('slugifies titles safely', () => {
    expect(slugify('Café & Résumé')).toBe('cafe-and-resume');
    expect(slugify('  Hello, World!  ')).toBe('hello-world');
    expect(slugify('')).toBe('');
  });

  it('maps LeetCode languages to extensions and display names', () => {
    expect(extensionForLanguage('C++')).toBe('.cpp');
    expect(extensionForLanguage('cpp')).toBe('.cpp');
    expect(extensionForLanguage('python3')).toBe('.py');
    expect(extensionForLanguage('Java')).toBe('.java');
    expect(extensionForLanguage('unknown')).toBeNull();
    expect(languageDisplayName('', 'cpp')).toBe('C++');
    expect(languageDisplayName('Python3', 'python3')).toBe('Python3');
  });

  it('formats percentiles to two decimals', () => {
    expect(formatPercent(92.345)).toBe('92.35');
    expect(formatPercent(undefined)).toBe('0');
  });

  it('round-trips UTF-8 through base64', () => {
    const sample = 'héllo 世界 🚀\nconst answer = 42;';
    expect(decodeBase64Utf8(encodeBase64Utf8(sample))).toBe(sample);
    expect(decodeBase64Utf8('')).toBe('');
  });

  it('merges stats and recalculates totals from problems', () => {
    const local = {
      solved: 99,
      easy: 99,
      medium: 99,
      hard: 99,
      shas: { '0001-two-sum/README.md': 'local-sha', 'README.md': 'root-sha' },
      problems: {
        '0001-two-sum': {
          title: 'Two Sum',
          difficulty: 'easy',
          language: 'Python3',
          topics: ['Array'],
          file: '0001-two-sum/0001-two-sum.py',
        },
        '0002-add-two-numbers': {
          title: 'Add Two Numbers',
          difficulty: 'medium',
          language: 'C++',
          topics: ['Linked List'],
        },
      },
    };
    const remote = {
      shas: {},
      problems: {
        '0002-add-two-numbers': {
          title: 'Add Two Numbers',
          difficulty: 'hard',
          language: 'Java',
          topics: ['Math'],
        },
        '0003-longest-substring': {
          title: 'Longest Substring',
          difficulty: 'medium',
          language: 'Go',
          topics: ['String'],
        },
        '0004-median-of-two-sorted-arrays': {
          title: 'Median of Two Sorted Arrays',
          difficulty: 'hard',
          language: 'Java',
          topics: ['Array'],
        },
      },
    };

    const merged = mergeStats(remote, local);
    expect(merged.solved).toBe(4);
    expect(merged.easy).toBe(1);
    expect(merged.medium).toBe(2);
    expect(merged.hard).toBe(1);
    expect(merged.problems['0002-add-two-numbers'].language).toBe('C++');
    expect(merged.problems['0003-longest-substring'].title).toBe('Longest Substring');
    expect(merged.problems['0004-median-of-two-sorted-arrays'].difficulty).toBe('hard');
    expect(merged.shas['README.md']).toBe('root-sha');
  });

  it('round-trips stats documents and ignores malformed JSON', () => {
    const stats = normalizeStats({
      problems: {
        '0001-two-sum': {
          title: 'Two Sum',
          difficulty: 'easy',
          language: 'Python3',
          topics: ['Array'],
        },
      },
    });
    const document = buildStatsDocument(stats, '2026-01-01T00:00:00.000Z');
    const parsed = JSON.parse(document);
    expect(parsed.schema).toBe('codebridge.stats.v1');
    expect(parsed.solved).toBe(1);
    expect(parseStatsDocument(document).problems['0001-two-sum'].title).toBe('Two Sum');
    expect(parseStatsDocument('not json').solved).toBe(0);
  });

  it('builds problem README markdown with a safe code fence', () => {
    const markdown = buildProblemReadme({
      number: '1',
      title: 'Two Sum',
      slug: 'two-sum',
      url: 'https://leetcode.com/problems/two-sum/',
      difficulty: 'easy',
      language: 'Python3',
      runtime: '42 ms',
      memory: '17.1 MB',
      runtimePercentile: 91.234,
      memoryPercentile: 88.1,
      content: '<p>Find two numbers.</p>',
      code: 'def solve():\n    return "```"\n',
    });

    expect(markdown).toContain('# 1. Two Sum');
    expect(markdown).toContain('**Difficulty:** Easy');
    expect(markdown).toContain('**Runtime:** 42 ms (beats 91.23%)');
    expect(markdown).toContain('**Memory:** 17.1 MB (beats 88.1%)');
    expect(markdown).toContain('<p>Find two numbers.</p>');
    expect(markdown).toContain('````python');
  });

  it('builds notes markdown', () => {
    expect(buildNotesMarkdown('  Use a hash map.\n')).toBe('# Notes\n\nUse a hash map.\n');
  });
});
