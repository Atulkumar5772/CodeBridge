<div align="center">

<img src="assets/banner.svg" alt="CodeBridge banner" width="100%"/>

<p>
  <a href="https://github.com/Atulkumar5772/CodeBridge/actions/workflows/ci.yml"><img src="https://github.com/Atulkumar5772/CodeBridge/actions/workflows/ci.yml/badge.svg?branch=main" alt="CI status"/></a>
  <a href="https://github.com/Atulkumar5772/CodeBridge/releases/latest"><img src="https://img.shields.io/github/v/release/Atulkumar5772/CodeBridge?style=flat-square" alt="Latest release"/></a>
  <a href="LICENSE"><img src="https://img.shields.io/github/license/Atulkumar5772/CodeBridge?style=flat-square" alt="MIT license"/></a>
  <img src="https://img.shields.io/badge/Manifest-V3-0ea5e9?style=flat-square" alt="Manifest V3"/>
  <img src="https://img.shields.io/badge/browsers-Chrome%20%7C%20Firefox-1f2937?style=flat-square" alt="Chrome and Firefox"/>
  <img src="https://img.shields.io/badge/backend-none-4ade80?style=flat-square" alt="No backend"/>
</p>

**Automatic LeetCode → GitHub synchronization for Chrome and Firefox.**

CodeBridge watches accepted submissions on LeetCode and pushes each solution to a GitHub repository you control. Every sync writes the solution file, a problem README with runtime and memory context, optional notes, and keeps a topics index and `stats.json` up to date.

<img src="assets/dashboard-preview.svg" alt="CodeBridge dashboard preview" width="900"/>

</div>

## Quick start

Requirements: Node.js 20+ and npm for building from source.

```bash
git clone https://github.com/Atulkumar5772/CodeBridge.git
cd CodeBridge
npm ci
npm test
npm run build
```

The build creates two ready-to-load extension folders:

| Browser | Folder | How to load |
| :--- | :--- | :--- |
| Chrome, Edge, Brave | `dist/chrome` | Open `chrome://extensions`, enable **Developer mode**, click **Load unpacked**, select the folder |
| Firefox | `dist/firefox` | Open `about:debugging#/runtime/this-firefox`, click **Load Temporary Add-on**, select `dist/firefox/manifest.json` |

You can also download the latest Chrome or Firefox zip from [Releases](https://github.com/Atulkumar5772/CodeBridge/releases), extract it, and load the extracted folder from the steps above.

1. Create a GitHub token at **GitHub → Settings → Developer settings → Personal access tokens**. A classic token with `repo` scope works; a fine-grained token needs **Contents: Read and write** and **Metadata: Read** for the target repository.
2. Open the CodeBridge toolbar popup, paste the token, and click **Connect GitHub**.
3. Open the dashboard to create a new private repository or link an existing one.
4. Submit an accepted solution on LeetCode. CodeBridge syncs it automatically; a **Sync with CodeBridge** button also appears on submission result pages.

## Features

- **Automatic accepted-submission sync** — detects submissions started with the submit button or `Ctrl/Cmd + Enter`, waits for the accepted result, and pulls the submission through LeetCode's GraphQL endpoint.
- **Manual re-sync** — a floating button on submission pages lets you upload or refresh a specific accepted submission without resubmitting.
- **Repository setup in the dashboard** — create a repository in one click (private by default) or link an existing one from your repository list or by `owner/repo`.
- **Clean file layout** — each problem gets its own zero-padded folder with the solution, `README.md`, and an optional `NOTES.md`.
- **Topic index** — the root repository README is rebuilt inside explicit marker comments, grouped by LeetCode topic tags and sorted by problem number. Hand-written content outside the markers is preserved.
- **Persistent stats** — `stats.json` stores solved counts and per-problem metadata; concurrent updates are merged before upload.
- **Language changes handled** — if you solve an existing problem in another language, the new solution is written and the superseded solution file is removed.
- **Local-first authentication** — the token lives in browser local extension storage; there is no OAuth server, analytics, or remote code.
- **Self-contained UI** — plain HTML, CSS and JavaScript bundled locally. No CDN styles, fonts, or third-party scripts are loaded at runtime.
- **Chrome and Firefox packages** — one source tree builds separate Manifest V3 outputs for both browsers.

## How it works

```mermaid
flowchart LR
  A[LeetCode submission<br/>click or Ctrl/Cmd+Enter] --> B[Content script<br/>watches result and fetches details]
  B --> C[Normalized submission payload]
  C --> D[Background worker<br/>GitHub REST + storage.local]
  D --> E[Solution + README<br/>optional NOTES]
  D --> F[Repository README<br/>topic index]
  D --> G[stats.json<br/>merged metrics]
```

1. The content script on `leetcode.com` watches submit actions and detects when LeetCode navigates to a new submission. It queries LeetCode GraphQL for the accepted submission's code, language, difficulty, topic tags, problem statement, notes, performance numbers, and front-end problem ID.
2. The content script sends a normalized payload to the background service worker. The worker owns all GitHub API calls and reads the token from storage.
3. The sync engine writes the problem folder, replaces only the generated block in the root README, merges remote stats with local stats, and saves the updated local state.

### Synced repository layout

```text
leetcode-solutions/
├── 0001-two-sum/
│   ├── README.md
│   └── 0001-two-sum.py
├── 0002-add-two-numbers/
│   ├── NOTES.md
│   ├── README.md
│   └── 0002-add-two-numbers.cpp
├── README.md          # generated topic index between marker comments
└── stats.json         # solved totals and problem metadata
```

### Supported languages

`C`, `C++`, `C#`, `Dart`, `Elixir`, `Erlang`, `Go`, `Java`, `JavaScript`, `Kotlin`, `MySQL`, `MS SQL Server`, `Oracle`, `Pandas`, `PHP`, `Python`, `Python3`, `Racket`, `Ruby`, `Rust`, `Scala`, `Swift`, and `TypeScript`.

## Extension popup

<img src="assets/popup-preview.svg" alt="CodeBridge popup preview" width="320"/>

The popup handles GitHub token connection and shows the linked repository plus Easy / Medium / Hard totals. Repository setup, unlink, refresh and the full synced-problem list live in the dashboard.

## Project structure

```text
CodeBridge/
├── assets/                     # banner, previews and extension icons
├── css/                        # shared, popup and dashboard styles
├── scripts/
│   ├── background.js           # message router for GitHub and storage actions
│   ├── content.js              # LeetCode submission watcher and manual sync button
│   ├── dashboard.js            # repository setup and stats UI
│   ├── popup.js                # token connection and summary UI
│   └── shared/
│       ├── core.js             # languages, stats merging, markdown and base64 helpers
│       ├── github.js           # GitHub REST client with conflict retry
│       ├── storage.js          # browser storage and messaging wrapper
│       ├── sync.js             # repository sync pipeline
│       └── topics.js           # topic index renderer and README merger
├── spec/                       # Jasmine unit tests
├── dashboard.html
├── popup.html
├── manifest-chrome.json
├── manifest-firefox.json
└── webpack.config.js
```

## Security and privacy

- **Token storage:** the GitHub token is saved in `storage.local` for the current browser profile. It is never written to a repository, page DOM, log line, or commit.
- **Network scope:** the extension talks only to `api.github.com` (from the background worker) and `leetcode.com` (from the content script on LeetCode pages). `host_permissions` is limited to `https://api.github.com/*`.
- **No external runtime code:** bundled scripts, styles and icons are shipped in the extension package. The extension-page CSP is `script-src 'self'; object-src 'self'`.
- **Token hygiene:** use a dedicated token with the smallest scope that works for your repository, and revoke it from GitHub if you stop using CodeBridge or suspect it was exposed.
- **Reports:** please report vulnerabilities privately through GitHub Security Advisories. See [SECURITY.md](SECURITY.md).

Releases before `1.1.0` are deprecated and should not be installed.

## Testing and CI

```bash
npm test          # Jasmine unit tests for shared modules
npm run build     # builds dist/chrome and dist/firefox
npm run verify    # tests, then builds
```

The test suite covers difficulty and language normalization, problem slugging, UTF-8 base64 encoding, stats merging and document round-trips, README problem generation, code-fence escaping, topic grouping/sorting, marker replacement, preservation of hand-written README content, and the sync pipeline against a fake GitHub REST server (new problems, language changes, stats conflict merging, and stats pull).

GitHub Actions runs `npm ci`, `npm test`, `npm run build`, and validates both generated manifests. See [.github/workflows/ci.yml](.github/workflows/ci.yml).

## Limitations

- **LeetCode UI coupling:** the extension relies on LeetCode's GraphQL schema and submit/result page structure. A platform redesign may require selector or query updates.
- **Accepted submissions only:** failed, pending, and non-accepted submissions are ignored.
- **Repository scope:** one repository is linked at a time. You can unlink and link another repository from the dashboard.
- **Topic index ownership:** only content between `<!-- CODEBRIDGE:TOPICS:START -->` and `<!-- CODEBRIDGE:TOPICS:END -->` is managed by CodeBridge.
- **Token permissions:** classic tokens need `repo`; fine-grained tokens must be granted access to the target repository with Contents write permission.
- **No automatic migration of remote files:** if `stats.json` is missing from a linked repository, CodeBridge starts stats from scratch while leaving existing files in place.

## Contributing

Issues and pull requests are welcome. See [CONTRIBUTING.md](CONTRIBUTING.md) for local setup, tests, and coding guidelines. Change history is tracked in [CHANGELOG.md](CHANGELOG.md).

## License

MIT License. See [LICENSE](LICENSE).

<div align="center">

**Atul Kumar** — CS student at PIET Jaipur, Red Hat intern, Salesforce developer.

[GitHub](https://github.com/Atulkumar5772) · [LinkedIn](https://www.linkedin.com/in/atul-kumar-454b34380/)

</div>
