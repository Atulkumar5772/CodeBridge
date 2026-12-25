import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import CopyPlugin from 'copy-webpack-plugin';

const root = path.dirname(fileURLToPath(import.meta.url));
const packageJson = JSON.parse(fs.readFileSync(path.join(root, 'package.json'), 'utf8'));
const chromeDir = path.join(root, 'dist', 'chrome');
const firefoxDir = path.join(root, 'dist', 'firefox');

function transformManifest() {
  return (_content, sourcePath) => {
    const manifest = JSON.parse(fs.readFileSync(sourcePath, 'utf8'));
    manifest.version = packageJson.version;
    return `${JSON.stringify(manifest, null, 2)}\n`;
  };
}

const copyFirefox = {
  apply(compiler) {
    compiler.hooks.afterEmit.tap('CodeBridgeCopyFirefox', () => {
      fs.rmSync(firefoxDir, { recursive: true, force: true });
      fs.cpSync(chromeDir, firefoxDir, { recursive: true });
      const firefoxManifest = JSON.parse(
        fs.readFileSync(path.join(root, 'manifest-firefox.json'), 'utf8')
      );
      firefoxManifest.version = packageJson.version;
      fs.writeFileSync(
        path.join(firefoxDir, 'manifest.json'),
        `${JSON.stringify(firefoxManifest, null, 2)}\n`
      );
    });
  },
};

export default {
  entry: {
    background: './scripts/background.js',
    content: './scripts/content.js',
    dashboard: './scripts/dashboard.js',
    popup: './scripts/popup.js',
  },
  output: {
    path: chromeDir,
    filename: 'scripts/[name].js',
    clean: true,
  },
  devtool: false,
  optimization: {
    minimize: false,
  },
  plugins: [
    new CopyPlugin({
      patterns: [
        { from: 'assets', to: 'assets' },
        { from: 'css', to: 'css' },
        { from: 'popup.html', to: 'popup.html' },
        { from: 'dashboard.html', to: 'dashboard.html' },
        {
          from: 'manifest-chrome.json',
          to: 'manifest.json',
          transform: transformManifest(),
        },
      ],
    }),
    copyFirefox,
  ],
};
