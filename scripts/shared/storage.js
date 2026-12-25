/**
 * Small promise wrapper around the WebExtension APIs used by both Chrome and Firefox.
 */
const extensionApi = globalThis.chrome ?? globalThis.browser;

export const STORAGE_KEYS = Object.freeze({
  TOKEN: 'cb.token',
  LOGIN: 'cb.login',
  REPO: 'cb.repo',
  STATS: 'cb.stats',
});

export function getLocal(keys) {
  return new Promise((resolve, reject) => {
    try {
      extensionApi.storage.local.get(keys, result => {
        const error = extensionApi.runtime.lastError;
        if (error) reject(new Error(error.message));
        else resolve(result || {});
      });
    } catch (error) {
      reject(error);
    }
  });
}

export function setLocal(values) {
  return new Promise((resolve, reject) => {
    try {
      extensionApi.storage.local.set(values, () => {
        const error = extensionApi.runtime.lastError;
        if (error) reject(new Error(error.message));
        else resolve();
      });
    } catch (error) {
      reject(error);
    }
  });
}

export function removeLocal(keys) {
  return new Promise((resolve, reject) => {
    try {
      extensionApi.storage.local.remove(keys, () => {
        const error = extensionApi.runtime.lastError;
        if (error) reject(new Error(error.message));
        else resolve();
      });
    } catch (error) {
      reject(error);
    }
  });
}

export function sendMessage(message) {
  return new Promise((resolve, reject) => {
    try {
      extensionApi.runtime.sendMessage(message, response => {
        const error = extensionApi.runtime.lastError;
        if (error) reject(new Error(error.message));
        else resolve(response);
      });
    } catch (error) {
      reject(error);
    }
  });
}

export function extensionUrl(path) {
  return extensionApi.runtime.getURL(path);
}

export function openTab(url) {
  if (extensionApi.tabs?.create) {
    extensionApi.tabs.create({ url });
  } else {
    window.open(url, '_blank', 'noopener');
  }
}

export { extensionApi };
