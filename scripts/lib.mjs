import fs from 'node:fs';
import path from 'node:path';
import os from 'node:os';
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

export function getSkillDir() {
  return path.resolve(__dirname, '..');
}

export function getStateDir(skillDir = getSkillDir()) {
  const dir = path.join(skillDir, '.state');
  fs.mkdirSync(dir, { recursive: true });
  return dir;
}

export function resolvePicturesDir() {
  if (process.platform === 'win32') {
    try {
      const out = execFileSync(
        'powershell',
        [
          '-NoProfile',
          '-Command',
          "[Console]::OutputEncoding = [System.Text.Encoding]::UTF8; [Environment]::GetFolderPath('MyPictures')"
        ],
        { encoding: 'utf8', timeout: 5000 }
      ).trim();
      if (out) return out;
    } catch {
      // Fallback below
    }
  }
  return path.join(os.homedir(), 'Pictures');
}

export function readConfig(skillDir = getSkillDir()) {
  const configPath = path.join(getStateDir(skillDir), 'config.json');
  if (!fs.existsSync(configPath)) return {};
  try {
    return JSON.parse(fs.readFileSync(configPath, 'utf8'));
  } catch {
    return {};
  }
}

export function writeConfig(config, skillDir = getSkillDir()) {
  const configPath = path.join(getStateDir(skillDir), 'config.json');
  fs.writeFileSync(configPath, JSON.stringify(config, null, 2) + '\n', 'utf8');
}

export function resolveGalleryDir(skillDir = getSkillDir()) {
  const config = readConfig(skillDir);
  const galleryDir = config.galleryDir
    ? path.resolve(config.galleryDir)
    : path.join(resolvePicturesDir(), 'AI图库');
  const indexDir = path.join(galleryDir, '_index');
  fs.mkdirSync(galleryDir, { recursive: true });
  fs.mkdirSync(indexDir, { recursive: true });
  return galleryDir;
}

export function toFileUri(absPath) {
  const resolved = path.resolve(absPath).replace(/\\/g, '/');
  const withLeadingSlash = resolved.startsWith('/') ? resolved : `/${resolved}`;
  const encoded = withLeadingSlash
    .split('/')
    .map((seg, idx) => {
      if (idx === 1 && /^[A-Za-z]:$/.test(seg)) return seg;
      return encodeURIComponent(seg).replace(/%3A/gi, ':');
    })
    .join('/');
  return `file://${encoded}`;
}

export function checkPluginInstalled() {
  const pluginsRoot = path.join(os.homedir(), '.gemini', 'config', 'plugins');
  if (!fs.existsSync(pluginsRoot)) {
    return { installed: false, pluginPath: null, version: null };
  }

  let entries = [];
  try {
    entries = fs.readdirSync(pluginsRoot, { withFileTypes: true });
  } catch {
    return { installed: false, pluginPath: null, version: null };
  }

  for (const entry of entries) {
    if (!entry.isDirectory()) continue;
    const candidateDir = path.join(pluginsRoot, entry.name);
    const pluginJsonPath = path.join(candidateDir, 'plugin.json');
    let meta = null;
    if (fs.existsSync(pluginJsonPath)) {
      try {
        meta = JSON.parse(fs.readFileSync(pluginJsonPath, 'utf8'));
      } catch {
        meta = null;
      }
    }
    const nameMatch = /^gemini-web-in-antigravity$/i.test(entry.name);
    const metaMatch = meta && /^gemini-web-in-antigravity$/i.test(String(meta.name || ''));
    if (nameMatch || metaMatch) {
      return {
        installed: true,
        pluginPath: candidateDir,
        version: meta?.version || null
      };
    }
  }

  return { installed: false, pluginPath: null, version: null };
}

export function defaultUserState() {
  return {
    firstRunCompleted: false,
    totalGenerations: 0,
    featuresUsed: {
      edit: false,
      refImage: false,
      preset: false,
      rollback: false,
      qa: false,
      fallback: false
    },
    lastNudgeFeature: null,
    lastNudgeAtCount: 0,
    nudgesMuted: false
  };
}

export function readUserState(skillDir = getSkillDir()) {
  const statePath = path.join(getStateDir(skillDir), 'user-state.json');
  const defaults = defaultUserState();
  if (!fs.existsSync(statePath)) return defaults;
  try {
    const parsed = JSON.parse(fs.readFileSync(statePath, 'utf8'));
    return {
      ...defaults,
      ...parsed,
      featuresUsed: {
        ...defaults.featuresUsed,
        ...(parsed.featuresUsed || {})
      }
    };
  } catch {
    return defaults;
  }
}

export function writeUserState(state, skillDir = getSkillDir()) {
  const statePath = path.join(getStateDir(skillDir), 'user-state.json');
  fs.writeFileSync(statePath, JSON.stringify(state, null, 2) + '\n', 'utf8');
}

export function detectImageFormat(buf) {
  if (!Buffer.isBuffer(buf) || buf.length < 12) {
    return { valid: false, format: null, ext: null };
  }
  // PNG: 89 50 4E 47 0D 0A 1A 0A
  if (
    buf[0] === 0x89 &&
    buf[1] === 0x50 &&
    buf[2] === 0x4e &&
    buf[3] === 0x47 &&
    buf[4] === 0x0d &&
    buf[5] === 0x0a &&
    buf[6] === 0x1a &&
    buf[7] === 0x0a
  ) {
    return { valid: true, format: 'png', ext: '.png' };
  }
  // JPEG: FF D8 FF
  if (buf[0] === 0xff && buf[1] === 0xd8 && buf[2] === 0xff) {
    return { valid: true, format: 'jpeg', ext: '.jpg' };
  }
  // WebP: RIFF....WEBP
  if (
    buf.toString('ascii', 0, 4) === 'RIFF' &&
    buf.toString('ascii', 8, 12) === 'WEBP'
  ) {
    return { valid: true, format: 'webp', ext: '.webp' };
  }
  // GIF: GIF8
  if (buf.toString('ascii', 0, 4) === 'GIF8') {
    return { valid: true, format: 'gif', ext: '.gif' };
  }
  // AVIF: ....ftypavif or ....ftypavis
  if (buf.toString('ascii', 4, 8) === 'ftyp') {
    const brand = buf.toString('ascii', 8, 12);
    if (brand === 'avif' || brand === 'avis') {
      return { valid: true, format: 'avif', ext: '.avif' };
    }
  }
  return { valid: false, format: null, ext: null };
}

export function sanitizeSlug(text) {
  const cleaned = String(text || '')
    .replace(/[<>:"/\\|?*\x00-\x1f]/g, ' ')
    .replace(/\s+/g, '-')
    .replace(/^[.\-]+|[.\-]+$/g, '')
    .slice(0, 32)
    .replace(/^[.\-]+|[.\-]+$/g, '');
  return cleaned || 'ai-image';
}

export function formatTimestamp(date = new Date()) {
  const pad = (n) => String(n).padStart(2, '0');
  const y = date.getFullYear();
  const m = pad(date.getMonth() + 1);
  const d = pad(date.getDate());
  const hh = pad(date.getHours());
  const mm = pad(date.getMinutes());
  const ss = pad(date.getSeconds());
  return `${y}${m}${d}-${hh}${mm}${ss}`;
}

export function resolveDownloadsDir(skillDir = getSkillDir()) {
  const config = readConfig(skillDir);
  if (config.downloadsDir) {
    return path.resolve(config.downloadsDir);
  }
  if (process.platform === 'win32') {
    try {
      const out = execFileSync(
        'powershell',
        [
          '-NoProfile',
          '-Command',
          "[Console]::OutputEncoding = [System.Text.Encoding]::UTF8; (New-Object -ComObject Shell.Application).NameSpace('shell:Downloads').Self.Path"
        ],
        { encoding: 'utf8', timeout: 5000 }
      ).trim();
      if (out) return out;
    } catch {
      // Fallback below
    }
  }
  return path.join(os.homedir(), 'Downloads');
}

export function readPendingTask(skillDir = getSkillDir()) {
  const pendingPath = path.join(getStateDir(skillDir), 'pending-task.json');
  if (!fs.existsSync(pendingPath)) return null;
  try {
    return JSON.parse(fs.readFileSync(pendingPath, 'utf8'));
  } catch {
    return null;
  }
}

export function writePendingTask(task, skillDir = getSkillDir()) {
  const pendingPath = path.join(getStateDir(skillDir), 'pending-task.json');
  fs.writeFileSync(pendingPath, JSON.stringify(task, null, 2) + '\n', 'utf8');
}

export function clearPendingTask(skillDir = getSkillDir()) {
  const pendingPath = path.join(getStateDir(skillDir), 'pending-task.json');
  if (fs.existsSync(pendingPath)) {
    fs.unlinkSync(pendingPath);
  }
}

export function findLatestGeminiDownload(downloadsDir, sinceMs = 0) {
  if (!downloadsDir || !fs.existsSync(downloadsDir)) return null;
  let entries = [];
  try {
    entries = fs.readdirSync(downloadsDir, { withFileTypes: true });
  } catch {
    return null;
  }

  const candidates = [];
  for (const entry of entries) {
    if (!entry.isFile()) continue;
    const name = entry.name;
    if (/\.(crdownload|tmp|part)$/i.test(name)) continue;
    if (!/^Gemini_Generated_Image.*\.(png|jpe?g|webp|gif|avif)$/i.test(name)) continue;
    const fullPath = path.join(downloadsDir, name);
    if (fs.existsSync(`${fullPath}.crdownload`)) continue;
    try {
      const stat = fs.statSync(fullPath);
      if (stat.mtimeMs >= sinceMs) {
        candidates.push({
          fullPath,
          name,
          size: stat.size,
          mtimeMs: stat.mtimeMs
        });
      }
    } catch {
      // Skip transient file errors
    }
  }

  candidates.sort((a, b) => b.mtimeMs - a.mtimeMs);
  return candidates.length > 0 ? candidates[0] : null;
}
