import {
  extensionForLanguage,
  languageDisplayName,
  normalizeDifficulty,
} from './shared/core.js';
import { isExtensionContextValid, sendMessage } from './shared/storage.js';

const SUBMISSION_PATTERN = /\/submissions\/(\d+)/;
const PENDING_STATUS_CODES = new Set([0, 1, 2, 3]);
const ACCEPTED_STATUS_CODE = 10;

const SUBMISSION_QUERY = `
  query codeBridgeSubmissionDetails($submissionId: Int!) {
    submissionDetails(submissionId: $submissionId) {
      statusCode
      timestamp
      code
      runtime
      runtimeDisplay
      runtimePercentile
      memory
      memoryDisplay
      memoryPercentile
      notes
      lang {
        name
        verboseName
      }
      question {
        questionId
        questionFrontendId
        title
        titleSlug
        content
        difficulty
        topicTags {
          name
        }
      }
    }
  }
`;

const QUESTION_QUERY = `
  query codeBridgeQuestion($titleSlug: String!) {
    question(titleSlug: $titleSlug) {
      questionId
      questionFrontendId
      title
      titleSlug
      content
      difficulty
      topicTags {
        name
      }
    }
  }
`;

const LATEST_SUBMISSION_QUERY = `
  query codeBridgeLatestSubmission($questionSlug: String!) {
    questionSubmissionList(offset: 0, limit: 1, questionSlug: $questionSlug) {
      submissions {
        id
        timestamp
        statusDisplay
      }
    }
  }
`;

const LEGACY_SUBMISSION_QUERY = `
  query codeBridgeLegacySubmission($questionSlug: String!) {
    submissionList(offset: 0, limit: 1, questionSlug: $questionSlug) {
      submissions {
        id
        timestamp
        statusDisplay
      }
    }
  }
`;

let toastTimer = null;
let manualButton = null;
let busy = false;
let watch = null;
let lastObservedUrlId = null;
const autoSyncedIds = new Set();
const inspectedUrlIds = new Set();

function csrfToken() {
  const entry = document.cookie
    .split(';')
    .map(part => part.trim())
    .find(part => part.startsWith('csrftoken='));
  return entry ? decodeURIComponent(entry.slice('csrftoken='.length)) : '';
}

async function graphql(query, variables, operationName) {
  const csrf = csrfToken();
  const res = await fetch('https://leetcode.com/graphql/', {
    method: 'POST',
    credentials: 'include',
    headers: {
      'content-type': 'application/json',
      ...(csrf ? { 'x-csrftoken': csrf } : {}),
    },
    body: JSON.stringify({ query, variables, operationName }),
  });

  if (!res.ok) {
    throw new Error(`LeetCode request failed (${res.status}).`);
  }

  const json = await res.json();
  if (Array.isArray(json?.errors) && json.errors.length > 0) {
    throw new Error(json.errors[0]?.message || 'LeetCode GraphQL error.');
  }
  return json?.data || {};
}

async function fetchSubmissionDetails(submissionId) {
  const data = await graphql(
    SUBMISSION_QUERY,
    { submissionId: Number(submissionId) },
    'codeBridgeSubmissionDetails'
  );
  const details = data?.submissionDetails;
  if (!details) return null;

  let question = details.question || {};
  const pathSlug = window.location.pathname.match(/\/problems\/([^/]+)/)?.[1];
  const slug = question.titleSlug || pathSlug;

  if (slug && (!question.questionFrontendId || !question.content || !question.difficulty)) {
    try {
      const fallback = await graphql(
        QUESTION_QUERY,
        { titleSlug: slug },
        'codeBridgeQuestion'
      );
      if (fallback?.question) {
        question = { ...fallback.question, ...question };
      }
    } catch {
      // The submission payload is still usable if the fallback request fails.
    }
  }

  question.titleSlug = question.titleSlug || slug || 'unknown-problem';
  question.questionFrontendId = question.questionFrontendId || question.questionId || '0';
  details.question = question;
  return details;
}

function buildPayload(details) {
  const question = details.question || {};
  const rawLanguage = details.lang || {};
  const verboseName = rawLanguage.verboseName || '';
  const rawName = rawLanguage.name || '';
  const languageName = languageDisplayName(verboseName, rawName);
  const extension = extensionForLanguage(verboseName, rawName, languageName);

  if (!extension) {
    throw new Error(`Language "${languageName}" is not supported yet.`);
  }

  const slug = String(question.titleSlug || 'unknown-problem');
  return {
    problem: {
      number: String(question.questionFrontendId || question.questionId || '0'),
      title: String(question.title || 'Unknown problem'),
      slug,
      difficulty: normalizeDifficulty(question.difficulty),
      content: String(question.content || ''),
      topics: Array.isArray(question.topicTags)
        ? question.topicTags.map(tag => String(tag?.name || '').trim()).filter(Boolean)
        : [],
      url: `https://leetcode.com/problems/${slug}/`,
    },
    code: String(details.code || ''),
    language: {
      name: rawName,
      verboseName: verboseName || languageName,
      extension,
    },
    performance: {
      runtime: String(details.runtimeDisplay || ''),
      memory: String(details.memoryDisplay || ''),
      runtimePercentile: Number(details.runtimePercentile) || 0,
      memoryPercentile: Number(details.memoryPercentile) || 0,
    },
    notes: String(details.notes || '').trim(),
  };
}

function injectStyles() {
  if (document.getElementById('cb-content-styles')) return;
  const style = document.createElement('style');
  style.id = 'cb-content-styles';
  style.textContent = `
    #cb-toast {
      position: fixed;
      left: 20px;
      top: 62px;
      z-index: 2147483647;
      max-width: 350px;
      padding: 11px 15px;
      border-radius: 12px;
      border: 1px solid rgba(148, 163, 184, 0.28);
      background: rgba(11, 18, 32, 0.96);
      color: #f8fafc;
      font: 500 13px/1.45 'Segoe UI', system-ui, -apple-system, sans-serif;
      box-shadow: 0 14px 36px rgba(2, 6, 23, 0.5);
      backdrop-filter: blur(12px);
      -webkit-backdrop-filter: blur(12px);
      opacity: 0;
      transform: translateY(-8px);
      transition: opacity 150ms ease, transform 150ms ease;
      pointer-events: none;
    }
    #cb-toast.visible { opacity: 1; transform: translateY(0); }
    #cb-toast.success {
      border-color: rgba(52, 211, 153, 0.55);
      box-shadow: 0 14px 36px rgba(2, 6, 23, 0.5), 0 0 0 1px rgba(52, 211, 153, 0.14);
    }
    #cb-toast.error {
      border-color: rgba(248, 113, 113, 0.55);
      box-shadow: 0 14px 36px rgba(2, 6, 23, 0.5), 0 0 0 1px rgba(248, 113, 113, 0.14);
    }
    #cb-toast.info {
      border-color: rgba(56, 189, 248, 0.55);
      box-shadow: 0 14px 36px rgba(2, 6, 23, 0.5), 0 0 0 1px rgba(56, 189, 248, 0.14);
    }
    #cb-sync-fab {
      position: fixed;
      left: 20px;
      top: 14px;
      z-index: 2147483646;
      display: inline-flex;
      align-items: center;
      gap: 9px;
      padding: 9px 15px;
      border: 1px solid rgba(56, 189, 248, 0.48);
      border-radius: 999px;
      background: linear-gradient(135deg, rgba(11, 18, 32, 0.96), rgba(17, 29, 53, 0.96));
      backdrop-filter: blur(12px);
      -webkit-backdrop-filter: blur(12px);
      color: #f8fafc;
      font: 600 13px/1 'Segoe UI', system-ui, -apple-system, sans-serif;
      letter-spacing: 0.01em;
      cursor: pointer;
      box-shadow: 0 10px 28px rgba(2, 6, 23, 0.45);
      transition: transform 140ms ease, border-color 140ms ease, box-shadow 140ms ease;
    }
    #cb-sync-fab:hover {
      transform: translateY(1px);
      border-color: #38bdf8;
      box-shadow: 0 14px 32px rgba(2, 6, 23, 0.55), 0 0 16px rgba(56, 189, 248, 0.22);
    }
    #cb-sync-fab:focus-visible {
      outline: 2px solid #38bdf8;
      outline-offset: 2px;
    }
    #cb-sync-fab:disabled { cursor: progress; opacity: 0.72; transform: none; }
    #cb-sync-fab .cb-fab-dot {
      width: 8px;
      height: 8px;
      border-radius: 50%;
      background: #38bdf8;
      box-shadow: 0 0 10px rgba(56, 189, 248, 0.85);
    }
    #cb-sync-fab .cb-fab-dot.spinning { animation: cb-pulse 0.9s ease-in-out infinite alternate; }
    @keyframes cb-pulse { from { opacity: 0.35; transform: scale(0.8); } to { opacity: 1; transform: scale(1.15); } }
  `;
  document.documentElement.appendChild(style);
}

function showToast(message, tone = 'info', duration = 4200) {
  injectStyles();
  let toast = document.getElementById('cb-toast');
  if (!toast) {
    toast = document.createElement('div');
    toast.id = 'cb-toast';
    document.documentElement.appendChild(toast);
  }
  toast.className = `visible ${tone}`;
  toast.textContent = message;
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => {
    toast.classList.remove('visible');
  }, duration);
}

function currentSubmissionId() {
  const match = window.location.pathname.match(SUBMISSION_PATTERN);
  return match ? match[1] : null;
}

function updateManualButton() {
  const id = currentSubmissionId();
  if (!id) {
    if (manualButton) manualButton.hidden = true;
    return;
  }

  injectStyles();
  if (!manualButton) {
    manualButton = document.createElement('button');
    manualButton.id = 'cb-sync-fab';
    manualButton.type = 'button';
    const dot = document.createElement('span');
    dot.className = 'cb-fab-dot';
    const label = document.createElement('span');
    label.className = 'cb-fab-label';
    label.textContent = 'Sync with CodeBridge';
    manualButton.append(dot, label);
    manualButton.addEventListener('click', () => {
      const submissionId = currentSubmissionId();
      if (submissionId) syncSubmissionById(submissionId);
    });
    document.documentElement.appendChild(manualButton);
  }

  manualButton.hidden = false;
  manualButton.disabled = busy;
  manualButton.querySelector('.cb-fab-dot').classList.toggle('spinning', busy);
  manualButton.querySelector('.cb-fab-label').textContent = busy
    ? 'Syncing…'
    : 'Sync with CodeBridge';
}

async function syncDetails(details) {
  const payload = buildPayload(details);
  const response = await sendMessage({ type: 'CB_SYNC_SUBMISSION', payload });
  if (!response?.ok) {
    throw new Error(response?.error || 'Sync failed.');
  }
  const result = response.result || {};
  showToast(
    `${result.created ? 'Synced' : 'Updated'} ${result.folder || 'solution'} to GitHub.`,
    'success'
  );
}

async function syncSubmissionById(submissionId) {
  if (busy) return;
  busy = true;
  updateManualButton();
  showToast('Checking submission…', 'info', 2600);
  try {
    const details = await fetchSubmissionDetails(submissionId);
    if (!details) throw new Error('Submission details are not ready yet.');
    if (Number(details.statusCode) !== ACCEPTED_STATUS_CODE) {
      throw new Error('Only accepted submissions can be synced.');
    }
    showToast('Syncing accepted solution…', 'info', 3000);
    await syncDetails(details);
  } catch (error) {
    showToast(error?.message || 'CodeBridge could not sync this submission.', 'error', 6000);
  } finally {
    busy = false;
    updateManualButton();
  }
}

function stopWatcher() {
  if (watch?.timer) clearInterval(watch.timer);
  watch = null;
}

function currentProblemSlug() {
  return window.location.pathname.match(/\/problems\/([^/]+)/)?.[1] || null;
}

async function findNewSubmissionId(state) {
  const urlId = currentSubmissionId();
  if (urlId && urlId !== state.initialId && !autoSyncedIds.has(urlId)) {
    return urlId;
  }

  const slug = currentProblemSlug();
  if (!slug) return null;

  try {
    const data = await graphql(
      LATEST_SUBMISSION_QUERY,
      { questionSlug: slug },
      'codeBridgeLatestSubmission'
    );
    const latest = data?.questionSubmissionList?.submissions?.[0];
    if (latest?.id) {
      const latestId = String(latest.id);
      const tsMs = Number(latest.timestamp) * 1000;
      if (
        latestId !== state.initialId &&
        !autoSyncedIds.has(latestId) &&
        Number.isFinite(tsMs) &&
        tsMs >= state.startedAt - 10000
      ) {
        return latestId;
      }
    }
  } catch {
    // Fallback to legacy query below
  }

  try {
    const data = await graphql(
      LEGACY_SUBMISSION_QUERY,
      { questionSlug: slug },
      'codeBridgeLegacySubmission'
    );
    const latest = data?.submissionList?.submissions?.[0];
    if (!latest?.id) return null;
    const latestId = String(latest.id);
    const tsMs = Number(latest.timestamp) * 1000;
    if (
      latestId !== state.initialId &&
      !autoSyncedIds.has(latestId) &&
      Number.isFinite(tsMs) &&
      tsMs >= state.startedAt - 10000
    ) {
      return latestId;
    }
  } catch {
    // Ignore transient GraphQL list errors while polling
  }
  return null;
}

async function handleAcceptedSubmission(id, details) {
  if (busy || autoSyncedIds.has(id)) return;
  autoSyncedIds.add(id);
  busy = true;
  updateManualButton();
  try {
    showToast('Accepted — syncing to GitHub…', 'info', 3000);
    await syncDetails(details);
  } catch (error) {
    autoSyncedIds.delete(id);
    showToast(error?.message || 'CodeBridge could not sync this submission.', 'error', 6000);
  } finally {
    busy = false;
    updateManualButton();
  }
}

function startWatcher(targetSubmissionId = null) {
  if (!isExtensionContextValid()) {
    stopWatcher();
    return;
  }
  stopWatcher();
  const state = {
    startedAt: Date.now(),
    initialId: targetSubmissionId ? null : currentSubmissionId(),
    targetId: targetSubmissionId,
    handledId: null,
    timer: null,
  };

  state.timer = setInterval(async () => {
    if (watch !== state) return;
    if (!isExtensionContextValid() || Date.now() - state.startedAt > 60000) {
      stopWatcher();
      return;
    }

    const id = state.targetId || (await findNewSubmissionId(state));
    if (!id || id === state.handledId) return;
    state.handledId = id;

    try {
      const details = await fetchSubmissionDetails(id);
      if (!details) {
        state.handledId = null;
        return;
      }

      // If triggered by URL change without button click, only auto-sync fresh (< 90s) submissions
      if (state.targetId && details.timestamp) {
        const ageMs = Date.now() - Number(details.timestamp) * 1000;
        if (Number.isFinite(ageMs) && ageMs > 90000) {
          stopWatcher();
          return;
        }
      }

      const statusCode = Number(details.statusCode);
      if (statusCode === ACCEPTED_STATUS_CODE) {
        stopWatcher();
        await handleAcceptedSubmission(id, details);
        return;
      }

      if (PENDING_STATUS_CODES.has(statusCode)) {
        state.handledId = null;
        return;
      }

      stopWatcher();
    } catch {
      state.handledId = null;
    }
  }, 800);

  watch = state;
}

function isSubmitButton(element) {
  if (!(element instanceof Element)) return false;
  const known = element.closest(
    '[data-e2e-locator="console-submit-button"], [data-e2e-locator="submit-btn"], [data-cy="submit-code-btn"], [data-e2e-locator*="submit"]'
  );
  if (known) return true;
  const btn = element.closest('button, [role="button"]');
  if (!btn || btn.id === 'cb-sync-fab') return false;
  const aria = (btn.getAttribute('aria-label') || '').trim().toLowerCase();
  const label = (btn.textContent || '').trim().toLowerCase();
  if (aria.includes('submit')) return true;
  return label === 'submit' || (label.startsWith('submit') && !label.includes('submissions'));
}

function checkUrlSubmissionTransition() {
  if (!isExtensionContextValid()) return;
  const id = currentSubmissionId();
  if (!id || id === lastObservedUrlId) return;
  lastObservedUrlId = id;
  if (inspectedUrlIds.has(id) || autoSyncedIds.has(id) || watch) return;
  inspectedUrlIds.add(id);
  startWatcher(id);
}

injectStyles();

document.addEventListener(
  'click',
  event => {
    if (isSubmitButton(event.target)) {
      setTimeout(startWatcher, 250);
    }
  },
  true
);

document.addEventListener(
  'keydown',
  event => {
    if (event.key === 'Enter' && (event.ctrlKey || event.metaKey)) {
      setTimeout(startWatcher, 250);
    }
  },
  true
);

lastObservedUrlId = currentSubmissionId();
if (lastObservedUrlId) {
  inspectedUrlIds.add(lastObservedUrlId);
}

setInterval(() => {
  updateManualButton();
  checkUrlSubmissionTransition();
}, 700);
updateManualButton();
