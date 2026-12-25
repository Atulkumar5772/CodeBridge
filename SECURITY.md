# Security Policy

## Supported versions

| Version | Supported |
| :--- | :---: |
| 1.1.x | Yes |
| < 1.1.0 | No |

CodeBridge releases before `1.1.0` are deprecated and should not be installed.

## Reporting a vulnerability

Please report security issues privately through GitHub Security Advisories:

https://github.com/Atulkumar5772/CodeBridge/security/advisories/new

Do not open a public issue for token exposure, permission bypasses, or script-injection problems. Include the extension version, browser version, reproduction steps, and any relevant console output with tokens removed.

## How CodeBridge handles credentials

- The GitHub personal access token is stored in `storage.local` for the current browser profile.
- GitHub API requests run in the background worker. The token is not rendered into the popup, dashboard, content script DOM, repository files, or commit messages.
- The extension makes network requests only to `api.github.com` and `leetcode.com`; its manifest grants host access only to `https://api.github.com/*`.
- Extension pages use `script-src 'self'; object-src 'self'`, and all UI assets are shipped locally without CDNs or remote scripts.
- There is no OAuth client secret in the source tree or build output.

If you paste a token into an older release, a shared machine, or a log, revoke it in GitHub settings and issue a replacement.
