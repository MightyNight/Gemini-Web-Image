import fs from 'node:fs';
import path from 'node:path';
import os from 'node:os';
import { execFileSync } from 'node:child_process';
import { checkPluginInstalled } from './lib.mjs';

const REPO_URL = 'https://github.com/MightyNight/Gemini-web-in-Antigravity.git';
const ZIP_URL = 'https://github.com/MightyNight/Gemini-web-in-Antigravity/archive/refs/heads/main.zip';

const MANUAL_FALLBACK = [
  '1. 打开 Antigravity 设置：Settings -> Browser -> Browser Actuation Rules。',
  '2. 在 Execute URLs 列表中手动添加 https://gemini.google.com 为 Allow（允许）。',
  '3. 首次调用内置 browser 打开 https://gemini.google.com 并手动完成 Google 账号登录，确认页面可用即可直接生图。'
];

function failResult(error, targetDir) {
  console.log(
    JSON.stringify(
      {
        ok: false,
        alreadyInstalled: false,
        method: null,
        pluginDir: targetDir,
        error: String(error?.message || error),
        manualFallback: MANUAL_FALLBACK
      },
      null,
      2
    )
  );
  process.exit(1);
}

const force = process.argv.includes('--force');
const nodeMajor = Number.parseInt(process.versions.node.split('.')[0], 10);
if (Number.isNaN(nodeMajor) || nodeMajor < 18) {
  failResult(`Node.js >= 18 required, found ${process.version}`, null);
}

const pluginsRoot = path.join(os.homedir(), '.gemini', 'config', 'plugins');
const targetDir = path.join(pluginsRoot, 'Gemini-web-in-Antigravity');

if (!force) {
  const existing = checkPluginInstalled();
  if (existing.installed) {
    console.log(
      JSON.stringify(
        {
          ok: true,
          alreadyInstalled: true,
          method: 'existing',
          pluginDir: existing.pluginPath,
          error: null,
          manualFallback: MANUAL_FALLBACK
        },
        null,
        2
      )
    );
    process.exit(0);
  }
}

fs.mkdirSync(pluginsRoot, { recursive: true });

let method = null;
let gitFailed = false;

try {
  if (fs.existsSync(targetDir)) {
    fs.rmSync(targetDir, { recursive: true, force: true });
  }
  execFileSync('git', ['clone', '--depth', '1', REPO_URL, targetDir], {
    stdio: 'pipe',
    timeout: 60000
  });
  method = 'git';
} catch {
  gitFailed = true;
}

if (gitFailed) {
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'gemini-web-agy-'));
  const zipPath = path.join(tmpDir, 'repo.zip');
  const extractDir = path.join(tmpDir, 'extract');
  try {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 45000);
    const res = await fetch(ZIP_URL, { signal: controller.signal });
    clearTimeout(timer);
    if (!res.ok) {
      throw new Error(`HTTP ${res.status} downloading ${ZIP_URL}`);
    }
    const buf = Buffer.from(await res.arrayBuffer());
    fs.writeFileSync(zipPath, buf);
    fs.mkdirSync(extractDir, { recursive: true });

    if (process.platform === 'win32') {
      execFileSync(
        'powershell',
        [
          '-NoProfile',
          '-Command',
          `Expand-Archive -Path '${zipPath.replace(/'/g, "''")}' -DestinationPath '${extractDir.replace(/'/g, "''")}' -Force`
        ],
        { stdio: 'pipe', timeout: 45000 }
      );
    } else {
      execFileSync('unzip', ['-q', zipPath, '-d', extractDir], {
        stdio: 'pipe',
        timeout: 45000
      });
    }

    const entries = fs.readdirSync(extractDir, { withFileTypes: true }).filter((d) => d.isDirectory());
    if (entries.length === 0) {
      throw new Error('Archive extracted no directory');
    }
    if (fs.existsSync(targetDir)) {
      fs.rmSync(targetDir, { recursive: true, force: true });
    }
    fs.cpSync(path.join(extractDir, entries[0].name), targetDir, { recursive: true });
    method = 'zip';
  } catch (err) {
    failResult(err, targetDir);
  } finally {
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
}

try {
  const npmCmd = process.platform === 'win32' ? 'npm.cmd' : 'npm';
  execFileSync(npmCmd, ['install', '--no-audit', '--no-fund'], {
    cwd: targetDir,
    stdio: 'pipe',
    timeout: 120000
  });
  const distHtml = path.join(targetDir, 'app', 'dist', 'panel.html');
  if (!fs.existsSync(distHtml)) {
    execFileSync(npmCmd, ['run', 'build'], {
      cwd: targetDir,
      stdio: 'pipe',
      timeout: 120000
    });
  }
} catch (err) {
  failResult(err, targetDir);
}

console.log(
  JSON.stringify(
    {
      ok: true,
      alreadyInstalled: false,
      method,
      pluginDir: targetDir,
      error: null,
      manualFallback: MANUAL_FALLBACK
    },
    null,
    2
  )
);
