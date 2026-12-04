import { execFileSync } from 'node:child_process';
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';

const args = process.argv.slice(2);
function getArg(flag, fallback) {
  const idx = args.indexOf(flag);
  return idx !== -1 && args[idx + 1] ? args[idx + 1] : fallback;
}

function detectVersionFromChangelog() {
  if (!fs.existsSync('CHANGELOG.md')) return 'v1.0.0';
  const text = fs.readFileSync('CHANGELOG.md', 'utf8');
  const m = text.match(/^##\s+\[?(v?\d+\.\d+\.\d+(?:-[0-9A-Za-z.-]+)?)\]?/m);
  if (!m) return 'v1.0.0';
  return m[1].startsWith('v') ? m[1] : `v${m[1]}`;
}

const rawVersion = getArg('--version', process.env.RELEASE_VERSION || detectVersionFromChangelog());
const version = rawVersion.startsWith('v') ? rawVersion : `v${rawVersion}`;
const pkgName = 'Gemini-Web-Image';
const distDir = path.resolve('dist');
const stageRoot = path.join(distDir, 'stage');
const stagePkgDir = path.join(stageRoot, pkgName);
const zipName = `${pkgName}-${version}.zip`;
const zipPath = path.join(distDir, zipName);
const sumsPath = path.join(distDir, 'SHA256SUMS.txt');

const includeEntries = [
  'SKILL.md',
  'README.md',
  'README.en.md',
  'LICENSE',
  'CHANGELOG.md',
  'SECURITY.md',
  'install.ps1',
  'install.sh',
  'install.bat',
  'scripts',
  'references'
];

const excludeNames = new Set(['.git', 'dist', '.data', '.state', 'node_modules', '.DS_Store', 'Thumbs.db']);

function copyFiltered(src, dest) {
  const name = path.basename(src);
  if (excludeNames.has(name) || name.endsWith('.log') || name.endsWith('.bak')) return;
  const stat = fs.statSync(src);
  if (stat.isDirectory()) {
    fs.mkdirSync(dest, { recursive: true });
    for (const child of fs.readdirSync(src)) {
      copyFiltered(path.join(src, child), path.join(dest, child));
    }
  } else {
    fs.copyFileSync(src, dest);
  }
}

fs.rmSync(stageRoot, { recursive: true, force: true });
fs.mkdirSync(stagePkgDir, { recursive: true });
if (fs.existsSync(zipPath)) fs.unlinkSync(zipPath);

for (const entry of includeEntries) {
  if (fs.existsSync(entry)) {
    copyFiltered(path.resolve(entry), path.join(stagePkgDir, entry));
  }
}

if (process.platform === 'win32') {
  execFileSync(
    'powershell',
    [
      '-NoProfile',
      '-Command',
      `Compress-Archive -Path '${stagePkgDir}' -DestinationPath '${zipPath}' -Force`
    ],
    { stdio: 'inherit' }
  );
} else {
  execFileSync('zip', ['-r', '-q', zipPath, pkgName], { cwd: stageRoot, stdio: 'inherit' });
}

fs.rmSync(stageRoot, { recursive: true, force: true });

const hash = crypto.createHash('sha256').update(fs.readFileSync(zipPath)).digest('hex');
fs.writeFileSync(sumsPath, `${hash}  ${zipName}\n`, 'utf8');

console.log(`✅ Built release package: ${zipPath}`);
console.log(`✅ SHA256SUMS.txt: ${hash}  ${zipName}`);
