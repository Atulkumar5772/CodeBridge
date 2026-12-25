# Contributing to CodeBridge

Thanks for helping improve CodeBridge. Keep changes focused, tested, and consistent with the existing vanilla JavaScript + Webpack structure.

## Local setup

```bash
git clone https://github.com/Atulkumar5772/CodeBridge.git
cd CodeBridge
npm ci
npm test
npm run build
```

Load `dist/chrome` from `chrome://extensions` (Developer mode → Load unpacked) or `dist/firefox` from `about:debugging#/runtime/this-firefox` (Load Temporary Add-on → select `manifest.json`).

## Making changes

- Keep shared pure logic in `scripts/shared/` so it can be tested with Jasmine without a browser.
- Run GitHub API calls from `scripts/background.js` or `scripts/shared/github.js`; do not move tokens into page DOM or content-script UI.
- Do not add remote scripts, remote stylesheets, analytics, or hard-coded secrets.
- Preserve README content outside `<!-- CODEBRIDGE:TOPICS:START -->` and `<!-- CODEBRIDGE:TOPICS:END -->`.
- Keep both manifests in sync and verify `npm run build` produces working `dist/chrome` and `dist/firefox` folders.
- Add or update tests in `spec/` when changing shared modules.

## Before opening a pull request

```bash
npm run verify
git diff --check
```

Please do not include personal access tokens, private repository contents, or generated `dist/` / `node_modules/` folders in commits.

## Bug reports and feature requests

Use the issue templates and include browser version, CodeBridge version, reproduction steps, and sanitized console output. Security issues should follow [SECURITY.md](SECURITY.md) instead of a public issue.
