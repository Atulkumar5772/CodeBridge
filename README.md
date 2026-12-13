<div align="center">

<img src="./assets/thumbnail.png" width="88" height="88" alt="CodeBridge Logo" />

# Code<span style="color:#ef4444">Bridge</span>

### **Automated LeetCode to GitHub Sync Engine (Manifest V3)**

<br/>

[![Manifest V3](https://img.shields.io/badge/Manifest-V3-ef4444?style=for-the-badge&logo=googlechrome&logoColor=white)](https://developer.chrome.com/docs/extensions/mv3/intro/)
[![LeetCode](https://img.shields.io/badge/LeetCode-GraphQL_Sync-FFA116?style=for-the-badge&logo=leetcode&logoColor=black)](https://leetcode.com/)
[![GitHub API](https://img.shields.io/badge/GitHub-REST_API_v3-181717?style=for-the-badge&logo=github&logoColor=white)](https://docs.github.com/en/rest)
[![Webpack 5](https://img.shields.io/badge/Webpack-5-8DD6F9?style=for-the-badge&logo=webpack&logoColor=black)](https://webpack.js.org/)
[![License: MIT](https://img.shields.io/badge/License-MIT-22c55e?style=for-the-badge)](./LICENSE)

<br/>

> **A lightweight, high-reliability Chrome & Firefox extension that automatically pushes your Accepted LeetCode solutions, runtime/memory percentiles, problem statements, and topic tags straight to GitHub — zero manual effort.**

</div>

---

## ✨ Why CodeBridge?

Most older LeetCode sync extensions break whenever LeetCode updates its React SPA DOM or GraphQL schema. **CodeBridge** is engineered to be rock-solid, independent, and fast:

<table>
  <tr>
    <td width="50%" valign="top">
      <h3>⚡ Instant Auto-Sync</h3>
      <ul>
        <li>Automatically detects <b>Accepted</b> submissions via LeetCode GraphQL + URL state tracking.</li>
        <li>Works seamlessly across <b>SPA problem transitions</b> and <code>Ctrl + Enter</code> / <code>Cmd + Enter</code> shortcuts.</li>
        <li>Pushes clean solution code, problem <code>README.md</code>, and <code>NOTES.md</code> in seconds.</li>
      </ul>
    </td>
    <td width="50%" valign="top">
      <h3>🔐 Private & Independent Auth</h3>
      <ul>
        <li>Connect directly with your own <b>GitHub Personal Access Token</b> — zero third-party OAuth middlemen.</li>
        <li><b>Auto-Fetch Repo Dropdown:</b> Automatically lists your existing GitHub repositories so you never have to type or guess repo names.</li>
        <li>One-click creation of a new private LeetCode repository.</li>
      </ul>
    </td>
  </tr>
  <tr>
    <td width="50%" valign="top">
      <h3>📊 Live Progress & Topic Indexing</h3>
      <ul>
        <li>Tracks <b>Easy / Medium / Hard</b> solved counts synced with persistent <code>stats.json</code>.</li>
        <li>Automatically organizes solved problems by LeetCode <b>Topic Tags</b> in your repository README.</li>
      </ul>
    </td>
    <td width="50%" valign="top">
      <h3>🎨 Modern Dark Cyber UI</h3>
      <ul>
        <li>Clean, zero-clutter dark dashboard & popup UI built for speed.</li>
        <li>Includes a manual <b>Sync w/ CodeBridge</b> button on submission pages for instant re-syncing.</li>
      </ul>
    </td>
  </tr>
</table>

---

## 🚀 Quick Installation (30-Second Setup)

### 📦 Option 1: Direct Download (No Coding Required — Recommended)

<div align="center">

<a href="https://github.com/Atulkumar5772/CodeBridge/releases/latest">
  <img src="https://img.shields.io/badge/📦_DOWNLOAD_CODEBRIDGE_v1.0.0-ONE--CLICK_ZIP_INSTALL-ef4444?style=for-the-badge&logo=googlechrome&logoColor=white&labelColor=0f172a" height="46" alt="Download CodeBridge Zip" />
</a>

</div>

<br/>

1. Download **`CodeBridge-v1.0.0.zip`** from the button above and **extract** it into a folder.
2. Open **`chrome://extensions/`** in Chrome / Brave / Edge and turn ON **Developer mode** (top-right toggle).
3. Click **Load unpacked** and select the extracted folder.
4. Click the **CodeBridge (`CB`)** icon in your toolbar:
   - Click **`1. Generate GitHub Token`** (creates a GitHub token with `repo` access).
   - Paste the token and click **`2. Connect CodeBridge`**.
   - Select your repository from the dropdown (or create a new private one) — **Done!**

<details>
<summary><b>🛠️ Option 2: Build from Source (For Developers)</b></summary>

```bash
git clone https://github.com/Atulkumar5772/CodeBridge.git
cd CodeBridge
npm install
npm run build
```

Then load the generated `dist/chrome` folder via `chrome://extensions/` -> **Load unpacked**.

</details>

---

## 🛠️ Tech Stack

<div align="center">

<img src="https://skillicons.dev/icons?i=js,html,css,webpack,nodejs,git,github" />

</div>

* **Extension Platform:** Chrome Manifest V3 (`service_worker`, `webNavigation`, `storage`)
* **APIs:** LeetCode GraphQL API (`submissionDetails`, `questionDetail`) & GitHub REST API v3
* **Bundler:** Webpack 5

---

## ⭐ Show Your Support

> **🌟 Support Open Source Tooling:** If **CodeBridge** helps keep your GitHub green and your DSA solutions organized, please consider giving it a **Star ⭐ on GitHub**! It takes 1 second and motivates future open-source developer tools.

<div align="center">

<a href="https://github.com/Atulkumar5772/CodeBridge">
  <img src="https://img.shields.io/badge/⭐_STAR_THIS_REPOSITORY-ON_GITHUB-FFD700?style=for-the-badge&logo=github&logoColor=black&labelColor=181717" height="42" alt="Star on GitHub" />
</a>

</div>

---

<div align="center">

### 🤝 Connect With Me

[![GitHub](https://img.shields.io/badge/GitHub-Atulkumar5772-181717?style=for-the-badge&logo=github&logoColor=white)](https://github.com/Atulkumar5772)
[![LinkedIn](https://img.shields.io/badge/LinkedIn-Atul_Kumar-0077B5?style=for-the-badge&logo=linkedin&logoColor=white)](https://www.linkedin.com/in/atul-kumar-454b34380/)
[![Email](https://img.shields.io/badge/Email-atulkumar181005@gmail.com-D14836?style=for-the-badge&logo=gmail&logoColor=white)](mailto:atulkumar181005@gmail.com)

<br/>

<sub>Engineered with precision and passion by **Atul Kumar**.</sub>

</div>
