import path from 'node:path';
import {
  getSkillDir,
  resolveGalleryDir,
  resolveDownloadsDir,
  toFileUri,
  checkPluginInstalled,
  readUserState,
  writeUserState,
  readConfig,
  writeConfig
} from './lib.mjs';

function parseArgs(argv) {
  const args = { muteNudges: false, unmuteNudges: false, setGallery: null, setDownloads: null };
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i];
    if (a === '--mute-nudges') args.muteNudges = true;
    else if (a === '--unmute-nudges') args.unmuteNudges = true;
    else if (a === '--set-gallery' && i + 1 < argv.length) {
      args.setGallery = argv[++i];
    } else if (a === '--set-downloads' && i + 1 < argv.length) {
      args.setDownloads = argv[++i];
    }
  }
  return args;
}

const args = parseArgs(process.argv.slice(2));
const skillDir = getSkillDir();

if (args.setGallery || args.setDownloads) {
  const cfg = readConfig(skillDir);
  if (args.setGallery) cfg.galleryDir = path.resolve(args.setGallery);
  if (args.setDownloads) cfg.downloadsDir = path.resolve(args.setDownloads);
  writeConfig(cfg, skillDir);
}

let state = readUserState(skillDir);
if (args.muteNudges) {
  state.nudgesMuted = true;
  writeUserState(state, skillDir);
} else if (args.unmuteNudges) {
  state.nudgesMuted = false;
  writeUserState(state, skillDir);
}

const plugin = checkPluginInstalled();
const galleryDir = resolveGalleryDir(skillDir);
const downloadsDir = resolveDownloadsDir(skillDir);
const installScript = path.join(skillDir, 'scripts', 'install-plugin.mjs');

const output = {
  pluginInstalled: plugin.installed,
  pluginPath: plugin.pluginPath,
  pluginVersion: plugin.version,
  galleryDir,
  galleryUri: toFileUri(galleryDir),
  downloadsDir,
  downloadsUri: toFileUri(downloadsDir),
  isFirstRun: !state.firstRunCompleted,
  totalGenerations: state.totalGenerations,
  featuresUsed: state.featuresUsed,
  nudgesMuted: state.nudgesMuted,
  installCommand: `node "${installScript}"`,
  manualFallbackSteps: [
    '1. 打开 Antigravity 设置：Settings -> Browser -> Browser Actuation Rules。',
    '2. 在 Execute URLs 列表中手动添加 https://gemini.google.com 为 Allow（允许）。',
    '3. 首次生图遇到登录页时，在内置浏览器面板手动登录 Google 账号（确认 Gemini Web 可正常使用），然后回复「已登录，继续」。'
  ]
};

console.log(JSON.stringify(output, null, 2));
