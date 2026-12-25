import {
  DEFAULT_REPO_README,
  mergeReadmeWithTopics,
  renderTopicIndex,
  TOPICS_END,
  TOPICS_START,
} from '../scripts/shared/topics.js';

function sampleStats() {
  return {
    problems: {
      '0010-regex-matching': {
        title: 'Regular Expression Matching',
        difficulty: 'hard',
        language: 'C++',
        topics: ['Dynamic Programming', 'String'],
      },
      '0001-two-sum': {
        title: 'Two Sum',
        difficulty: 'easy',
        language: 'Python3',
        topics: ['Array', 'Hash Table'],
      },
      '0002-add-two-numbers': {
        title: 'Add Two Numbers',
        difficulty: 'medium',
        language: 'Java',
        topics: ['Array', 'Linked List'],
      },
      '0005-no-tags': {
        title: 'No Tags',
        difficulty: 'unknown',
        language: 'Rust',
        topics: [],
      },
    },
  };
}

describe('topic index generation', () => {
  it('groups problems by topic and sorts topics and problem numbers', () => {
    const block = renderTopicIndex(sampleStats());
    const arrayIndex = block.indexOf('## Array');
    const hashIndex = block.indexOf('## Hash Table');
    const linkedIndex = block.indexOf('## Linked List');
    const uncategorizedIndex = block.indexOf('## Uncategorized');

    expect(arrayIndex).toBeGreaterThan(-1);
    expect(hashIndex).toBeGreaterThan(arrayIndex);
    expect(linkedIndex).toBeGreaterThan(hashIndex);
    expect(uncategorizedIndex).toBeGreaterThan(linkedIndex);
    expect(block.indexOf('0001-two-sum')).toBeLessThan(block.indexOf('0002-add-two-numbers'));
    expect(block).toContain('| [0001-two-sum](./0001-two-sum) | Easy | Python3 |');
    expect(block).toContain('| [0010-regex-matching](./0010-regex-matching) | Hard | C++ |');
    expect(block).toContain('| [0005-no-tags](./0005-no-tags) | Unknown | Rust |');
  });

  it('creates a default README with topic markers when none exists', () => {
    const readme = mergeReadmeWithTopics('', sampleStats());
    expect(readme.startsWith(DEFAULT_REPO_README.trim())).toBe(true);
    expect(readme).toContain(TOPICS_START);
    expect(readme).toContain(TOPICS_END);
    expect(readme).toContain('## Hash Table');
  });

  it('replaces only the generated block and keeps manual content', () => {
    const initial = mergeReadmeWithTopics('# My solutions\n\nNotes before.\n', {
      problems: {
        '0001-two-sum': {
          title: 'Two Sum',
          difficulty: 'easy',
          language: 'Python3',
          topics: ['Array'],
        },
      },
    });
    const customized = initial.replace(
      TOPICS_END,
      `${TOPICS_END}\n\nHand-written footer notes.\n`
    ).replace('# My solutions', '# My solutions\n\nHand-written intro.');

    const updated = mergeReadmeWithTopics(customized, sampleStats());
    expect(updated).toContain('Hand-written intro.');
    expect(updated).toContain('Hand-written footer notes.');
    expect(updated).toContain('## Dynamic Programming');
    expect(updated).toContain('| [0002-add-two-numbers](./0002-add-two-numbers) | Medium | Java |');
    expect(updated.split(TOPICS_START).length).toBe(2);
    expect(updated.split(TOPICS_END).length).toBe(2);
  });

  it('appends a generated block to an existing README without markers', () => {
    const existing = '# Existing README\n\nSome manual content.\n';
    const merged = mergeReadmeWithTopics(existing, sampleStats());
    expect(merged.startsWith(existing.trimEnd())).toBe(true);
    expect(merged).toContain(TOPICS_START);
    expect(merged.indexOf(TOPICS_START)).toBeGreaterThan(existing.length - 1);
  });

  it('renders an empty-state block for an empty stats object', () => {
    const block = renderTopicIndex({ problems: {} });
    expect(block).toContain('_No problems synced yet._');
  });
});
