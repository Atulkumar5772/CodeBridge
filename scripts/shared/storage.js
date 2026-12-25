/**
 * Small promise wrapper around the WebExtension APIs used by both Chrome and Firefox.
 */
const extensionApi = globalThis.chrome ?? globalThis.browser;

function contextInvalidatedError() {
  return new Error('CodeBridge was reloaded or updated. Please refresh this tab and try again.');
}

export function isExtensionContextValid() {
  try {
    return Boolean(extensionApi?.runtime?.id && typeof extensionApi.runtime.sendMessage === 'function');
  } catch {
    return false;
  }
}

export const STORAGE_KEYS = Object.freeze({
  TOKEN: 'cb.token',
  LOGIN: 'cb.login',
  REPO: 'cb.repo',
  STATS: 'cb.stats',
});

export function getLocal(keys) {
  return new Promise((resolve, reject) => {
    try {
      if (!extensionApi?.storage?.local?.get) {
        reject(contextInvalidatedError());
        return;
      }
      extensionApi.storage.local.get(keys, result => {
        const error = extensionApi.runtime?.lastError;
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
      if (!extensionApi?.storage?.local?.set) {
        reject(contextInvalidatedError());
        return;
      }
      extensionApi.storage.local.set(values, () => {
        const error = extensionApi.runtime?.lastError;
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
      if (!extensionApi?.storage?.local?.remove) {
        reject(contextInvalidatedError());
        return;
      }
      extensionApi.storage.local.remove(keys, () => {
        const error = extensionApi.runtime?.lastError;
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
      if (!isExtensionContextValid()) {
        reject(contextInvalidatedError());
        return;
      }
      extensionApi.runtime.sendMessage(message, response => {
        const error = extensionApi.runtime?.lastError;
        if (error) reject(new Error(error.message));
        else resolve(response);
      });
    } catch (error) {
      reject(error);
    }
  });
}

export function extensionUrl(path) {
  if (!extensionApi?.runtime?.getURL) {
    throw contextInvalidatedError();
  }
  return extensionApi.runtime.getURL(path);
}

export function openTab(url) {
  if (extensionApi?.tabs?.create) {
    extensionApi.tabs.create({ url });
  } else {
    window.open(url, '_blank', 'noopener');
  }
}

export { extensionApi };
