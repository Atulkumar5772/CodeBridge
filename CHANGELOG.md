# Changelog

All notable changes to CodeBridge are documented here.

## [1.1.1] - 2026-12-26

### Fixed

- Auto-sync now detects any LeetCode submit button (not only data-e2e-locator matches) and handles both mouse clicks and `Ctrl/Cmd + Enter`.
- Auto-sync polls LeetCode's submission history (`questionSubmissionList`, with `submissionList` fallback) so accepted solutions are detected even when the page does not navigate to the submission URL.
- Added a continuous URL submission watcher with a 90-second freshness check to sync accepted submissions opened directly in a tab.
- Guarded content scripts and storage helpers against invalidated extension contexts after reloads or updates.
- Moved the **Sync with CodeBridge** button and toast to the upper-left so they no longer overlap LeetCode's own controls.

## [1.1.0] - 2026-12-25

### Added

- Clean, self-contained Manifest V3 extension for Chrome and Firefox.
- Automatic sync for accepted LeetCode submissions using LeetCode GraphQL submission details.
- Manual **Sync with CodeBridge** action on submission result pages.
- Dashboard for creating private repositories or linking existing repositories.
- Per-problem folders with solution code, problem README, and optional notes.
- Generated repository topic index with marker-protected manual content.
- Persistent `stats.json` with conflict-aware merging and local progress totals.
- Jasmine unit tests for shared helpers, stats merging, markdown generation, and topic indexing.
- GitHub Actions CI workflow for tests, builds, and manifest validation.

### Changed

- Rebuilt popup and dashboard UI with local CSS and no external CDN dependencies.
- Moved GitHub API calls to the background worker with local token storage.
- Added clean language-change handling that removes superseded solution files.

### Security

- Removed OAuth client code and all hard-coded credentials from the source tree.
- Restricted host permissions to `https://api.github.com/*` and removed unused permissions.
- Replaced legacy storage keys and issued a fresh `1.1.0` release package.
