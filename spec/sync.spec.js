import {
  buildStatsDocument,
  decodeBase64Utf8,
  parseStatsDocument,
} from '../scripts/shared/core.js';
import { pullStatsFromRepo, syncSubmission } from '../scripts/shared/sync.js';

class FakeGitHub {
  constructor() {
    this.files = new Map();
    this.commits = [];
    this.counter = 0;
  }

  seed(path, text, sha = `seed-${path}`) {
    this.files.set(path, { text, sha });
  }

  text(path) {
    return this.files.get(path)?.text;
  }

  install() {
    globalThis.fetch = async (url, options = {}) => {
      const prefix = 'https://api.github.com/repos/owner/repo/contents/';
      if (!String(url).startsWith(prefix)) {
        throw new Error(`Unexpected URL in test: ${url}`);
      }
      const path = decodeURIComponent(String(url).slice(prefix.length));
      const method = (options.method || 'GET').toUpperCase();
      const body = options.body ? JSON.parse(options.body) : {};

      if (method === 'GET') {
        const existing = this.files.get(path);
        if (!existing) return response(404, { message: 'Not Found' });
        return response(200, {
          sha: existing.sha,
          content: Buffer.from(existing.text, 'utf8').toString('base64'),
          type: 'file',
        });
      }

      if (method === 'PUT') {
        const existing = this.files.get(path);
        if (existing && !body.sha) {
          return response(422, { message: 'Invalid request. "sha" wasn\'t supplied.' });
        }
        if (existing && body.sha !== existing.sha) {
          return response(409, { message: 'sha does not match the current file.' });
        }
        const text = decodeBase64Utf8(body.content);
        const sha = `sha-${++this.counter}`;
        this.files.set(path, { text, sha });
        this.commits.push({ path, message: body.message });
        return response(existing ? 200 : 201, { content: { sha } });
      }

      if (method === 'DELETE') {
        const existing = this.files.get(path);
        if (!existing || existing.sha !== body.sha) {
          return response(409, { message: 'sha does not match the current file.' });
        }
        this.files.delete(path);
        this.commits.push({ path, message: body.message });
        return response(200, {});
      }

      return response(405, { message: 'Method not allowed' });
    };
  }
}

function response(status, data) {
  return {
    ok: status >= 200 && status < 300,
    status,
    statusText: String(status),
    json: async () => data,
  };
}

function basePayload(overrides = {}) {
  return {
    problem: {
      number: '1',
      title: 'Two Sum',
      slug: 'two-sum',
      difficulty: 'easy',
      content: '<p>Find two numbers that add up to target.</p>',
      topics: ['Array', 'Hash Table'],
      url: 'https://leetcode.com/problems/two-sum/',
    },
    code: 'class Solution:\n    def twoSum(self, nums, target):\n        pass',
    language: { name: 'python3', verboseName: 'Python3', extension: '.py' },
    performance: {
      runtime: '42 ms',
      memory: '17.1 MB',
      runtimePercentile: 91.234,
      memoryPercentile: 88.5,
    },
    notes: 'Use a hash map for O(n) lookup.',
    ...overrides,
  };
}

describe('sync pipeline', () => {
  const originalFetch = globalThis.fetch;
  let github;

  beforeEach(() => {
    github = new FakeGitHub();
    github.install();
  });

  afterEach(() => {
    globalThis.fetch = originalFetch;
  });

  it('writes solution, problem README, notes, root topic index and stats', async () => {
    const { stats, result } = await syncSubmission({
      token: 'test-token',
      repo: 'owner/repo',
      stats: null,
      payload: basePayload(),
    });

    expect(result.created).toBe(true);
    expect(result.folder).toBe('0001-two-sum');
    expect(stats.solved).toBe(1);
    expect(stats.easy).toBe(1);
    expect(stats.problems['0001-two-sum'].language).toBe('Python3');
    expect(stats.problems['0001-two-sum'].file).toBe('0001-two-sum/0001-two-sum.py');
    expect(stats.shas['0001-two-sum/0001-two-sum.py']).toBeTruthy();

    expect(github.text('0001-two-sum/README.md')).toContain('# 1. Two Sum');
    expect(github.text('0001-two-sum/README.md')).toContain('**Runtime:** 42 ms (beats 91.23%)');
    expect(github.text('0001-two-sum/0001-two-sum.py')).toContain('def twoSum');
    expect(github.text('0001-two-sum/NOTES.md')).toBe(
      '# Notes\n\nUse a hash map for O(n) lookup.\n'
    );

    const rootReadme = github.text('README.md');
    expect(rootReadme).toContain('<!-- CODEBRIDGE:TOPICS:START -->');
    expect(rootReadme).toContain('## Array');
    expect(rootReadme).toContain('## Hash Table');
    expect(rootReadme).toContain('| [0001-two-sum](./0001-two-sum) | Easy | Python3 |');

    const remoteStats = parseStatsDocument(github.text('stats.json'));
    expect(remoteStats.solved).toBe(1);
    expect(remoteStats.problems['0001-two-sum'].title).toBe('Two Sum');
  });

  it('updates an existing problem without double counting and removes the old language file', async () => {
    const first = await syncSubmission({
      token: 'test-token',
      repo: 'owner/repo',
      stats: null,
      payload: basePayload(),
    });

    const second = await syncSubmission({
      token: 'test-token',
      repo: 'owner/repo',
      stats: first.stats,
      payload: basePayload({
        code: 'function twoSum(nums: number[], target: number): number[] { return []; }',
        language: { name: 'typescript', verboseName: 'TypeScript', extension: '.ts' },
        notes: '',
        problem: {
          ...basePayload().problem,
          topics: ['Array'],
        },
      }),
    });

    expect(second.result.created).toBe(false);
    expect(second.stats.solved).toBe(1);
    expect(second.stats.easy).toBe(1);
    expect(second.stats.problems['0001-two-sum'].language).toBe('TypeScript');
    expect(second.stats.problems['0001-two-sum'].file).toBe('0001-two-sum/0001-two-sum.ts');
    expect(github.text('0001-two-sum/0001-two-sum.py')).toBeUndefined();
    expect(github.text('0001-two-sum/0001-two-sum.ts')).toContain('function twoSum');
    expect(github.text('0001-two-sum/NOTES.md')).toBe(
      '# Notes\n\nUse a hash map for O(n) lookup.\n'
    );

    const rootReadme = github.text('README.md');
    expect(rootReadme).toContain('## Array');
    expect(rootReadme).not.toContain('## Hash Table');
    expect(rootReadme).toContain('TypeScript');

    const remoteStats = parseStatsDocument(github.text('stats.json'));
    expect(remoteStats.solved).toBe(1);
    expect(remoteStats.problems['0001-two-sum'].language).toBe('TypeScript');
  });

  it('merges remote stats before uploading stats.json', async () => {
    const remoteStats = {
      solved: 1,
      easy: 0,
      medium: 1,
      hard: 0,
      problems: {
        '0002-add-two-numbers': {
          number: '2',
          title: 'Add Two Numbers',
          slug: 'add-two-numbers',
          difficulty: 'medium',
          language: 'C++',
          topics: ['Linked List'],
          file: '0002-add-two-numbers/0002-add-two-numbers.cpp',
          url: 'https://leetcode.com/problems/add-two-numbers/',
        },
      },
    };
    github.seed('stats.json', buildStatsDocument(remoteStats, '2026-01-01T00:00:00.000Z'));

    const pulled = await pullStatsFromRepo('test-token', 'owner/repo');
    expect(pulled.solved).toBe(1);
    expect(pulled.problems['0002-add-two-numbers'].title).toBe('Add Two Numbers');

    const { stats } = await syncSubmission({
      token: 'test-token',
      repo: 'owner/repo',
      stats: pulled,
      payload: basePayload(),
    });

    expect(stats.solved).toBe(2);
    expect(stats.easy).toBe(1);
    expect(stats.medium).toBe(1);
    expect(Object.keys(stats.problems).sort()).toEqual([
      '0001-two-sum',
      '0002-add-two-numbers',
    ]);

    const remote = parseStatsDocument(github.text('stats.json'));
    expect(remote.solved).toBe(2);
    expect(remote.easy).toBe(1);
    expect(remote.medium).toBe(1);
  });

  it('preserves hand-written repository README content outside the topic markers', async () => {
    github.seed(
      'README.md',
      '# My LeetCode Journey\n\nCustom intro.\n\n<!-- CODEBRIDGE:TOPICS:START -->\nold\n<!-- CODEBRIDGE:TOPICS:END -->\n\nCustom footer.\n'
    );

    await syncSubmission({
      token: 'test-token',
      repo: 'owner/repo',
      stats: null,
      payload: basePayload(),
    });

    const rootReadme = github.text('README.md');
    expect(rootReadme).toContain('# My LeetCode Journey');
    expect(rootReadme).toContain('Custom intro.');
    expect(rootReadme).toContain('Custom footer.');
    expect(rootReadme).toContain('## Hash Table');
    expect(rootReadme).not.toContain('\nold\n');
  });
});
