import fs from 'node:fs';
import path from 'node:path';
import {
  getSkillDir,
  resolveGalleryDir,
  resolveDownloadsDir,
  readPendingTask,
  clearPendingTask,
  findLatestGeminiDownload,
  toFileUri,
  readUserState,
  writeUserState,
  detectImageFormat,
  sanitizeSlug,
  formatTimestamp
} from './lib.mjs';

function parseArgs(argv) {
  const opts = {
    source: null,
    fromDownloads: false,
    keepSource: false,
    task: null,
    taskId: null,
    mode: null,
    preset: null,
    qa: null,
    request: null,
    prompt: null,
    parent: null,
    move: false,
    lookupVersion: null,
    listRecent: null
  };

  for (let i = 0; i < argv.length; i++) {
    const a = argv[i];
    if (a === '--source' && i + 1 < argv.length) opts.source = argv[++i];
    else if (a === '--from-downloads') opts.fromDownloads = true;
    else if (a === '--keep-source') opts.keepSource = true;
    else if (a === '--task' && i + 1 < argv.length) opts.task = argv[++i];
    else if (a === '--task-id' && i + 1 < argv.length) opts.taskId = argv[++i];
    else if (a === '--mode' && i + 1 < argv.length) opts.mode = argv[++i];
    else if (a === '--preset' && i + 1 < argv.length) opts.preset = argv[++i];
    else if (a === '--qa' && i + 1 < argv.length) opts.qa = argv[++i] === 'true';
    else if (a === '--request' && i + 1 < argv.length) opts.request = argv[++i];
    else if (a === '--prompt' && i + 1 < argv.length) opts.prompt = argv[++i];
    else if (a === '--parent' && i + 1 < argv.length) opts.parent = argv[++i];
    else if (a === '--move') opts.move = true;
    else if (a === '--lookup-version' && i + 1 < argv.length) {
      opts.lookupVersion = Number.parseInt(argv[++i], 10);
    } else if (a === '--list-recent') {
      const next = argv[i + 1];
      if (next && !next.startsWith('--')) {
        opts.listRecent = Number.parseInt(argv[++i], 10) || 10;
      } else {
        opts.listRecent = 10;
      }
    }
  }
  return opts;
}

function readHistory(historyPath) {
  if (!fs.existsSync(historyPath)) return [];
  const raw = fs.readFileSync(historyPath, 'utf8');
  const records = [];
  for (const line of raw.split(/\r?\n/)) {
    const trimmed = line.trim();
    if (!trimmed) continue;
    try {
      records.push(JSON.parse(trimmed));
    } catch {
      // Skip malformed line
    }
  }
  return records;
}

function computeContextualNudge(state, { mode, version, request }) {
  if (state.nudgesMuted) return null;

  const fu = state.featuresUsed;
  const req = String(request || '');
  const sinceLast = state.totalGenerations - (state.lastNudgeAtCount || 0);

  // Rule 1: Rollback hint (bypasses cooldown once at v3+)
  if (version >= 3 && !fu.rollback) {
    return {
      feature: 'rollback',
      text: '小贴士：如果觉得越改越偏，直接说「改图 回到 v1，只把……改成……」即可基于早期版本重新分支微调。'
    };
  }

  // Rule 4: Text-in-image QA hint (bypasses cooldown once)
  if (/(文字|标题|字|海报|封面|slogan|Logo)/i.test(req) && !fu.qa) {
    return {
      feature: 'qa',
      text: '小贴士：含文字的画面可在指令里加上「开启质检」，下载后会自动审图排查错别字或局部畸形。'
    };
  }

  if (sinceLast < 2) return null;

  // Rule 2: First-time edit hint on 2nd new generation
  if (mode === 'new' && state.totalGenerations === 2 && !fu.edit) {
    return {
      feature: 'edit',
      text: '小贴士：想微调细节时直接回复「改图 + 修改意见」，会在当前原图上下文上修改，画风和主体更稳定。'
    };
  }

  // Rule 3: Presets hint
  if (/(封面|海报|图标|头像|PPT|小红书|公众号|横幅|壁纸)/i.test(req) && !fu.preset) {
    return {
      feature: 'preset',
      text: '小贴士：回复「生图预设」可查看并套用公众号封面、小红书、App图标等内置尺寸与画风模板。'
    };
  }

  // Rule 5: Reference image hint
  if (state.totalGenerations >= 3 && !fu.refImage) {
    return {
      feature: 'refImage',
      text: '小贴士：支持图生图垫图——发送「生图 参考 <本地图片路径> ...」即可基于底图换背景或转风格。'
    };
  }

  return null;
}

const opts = parseArgs(process.argv.slice(2));
const skillDir = getSkillDir();
const galleryDir = resolveGalleryDir(skillDir);
const galleryUri = toFileUri(galleryDir);
const historyPath = path.join(galleryDir, '_index', 'history.jsonl');
const records = readHistory(historyPath);

if (opts.listRecent !== null) {
  const recent = records.slice(-opts.listRecent).reverse();
  console.log(
    JSON.stringify(
      {
        ok: true,
        galleryDir,
        galleryUri,
        totalRecords: records.length,
        recent
      },
      null,
      2
    )
  );
  process.exit(0);
}

if (opts.lookupVersion !== null) {
  let targetTaskId = opts.taskId;
  if (!targetTaskId && records.length > 0) {
    targetTaskId = records[records.length - 1].taskId;
  }
  const match = [...records]
    .reverse()
    .find((r) => r.taskId === targetTaskId && Number(r.version) === opts.lookupVersion);

  if (!match) {
    console.log(
      JSON.stringify(
        {
          ok: false,
          error: `Version v${opts.lookupVersion} not found for taskId=${targetTaskId || '(none)'}`
        },
        null,
        2
      )
    );
    process.exit(1);
  }
  console.log(JSON.stringify({ ok: true, ...match }, null, 2));
  process.exit(0);
}

if (!opts.source && opts.fromDownloads) {
  const downloadsDir = resolveDownloadsDir(skillDir);
  const pending = readPendingTask(skillDir) || {};
  opts.task = opts.task || pending.task || 'ai-image';
  opts.taskId = opts.taskId || pending.taskId || null;
  opts.mode = opts.mode || pending.mode || 'new';
  opts.preset = opts.preset || pending.preset || null;
  opts.qa = opts.qa !== null ? opts.qa : Boolean(pending.qa);
  opts.request = opts.request !== null ? opts.request : (pending.request || '');
  opts.prompt = opts.prompt !== null ? opts.prompt : (pending.prompt || '');
  opts.parent = opts.parent || pending.parent || null;
  opts.move = !opts.keepSource;

  const latest = findLatestGeminiDownload(downloadsDir, 0);
  if (!latest) {
    console.log(
      JSON.stringify(
        {
          ok: false,
          error: 'Downloads 目录下未找到可归档的 Gemini_Generated_Image 图片文件',
          downloadsDir
        },
        null,
        2
      )
    );
    process.exit(1);
  }
  opts.source = latest.fullPath;
}

opts.task = opts.task || 'ai-image';
opts.mode = opts.mode || 'new';
opts.qa = Boolean(opts.qa);
opts.request = opts.request || '';
opts.prompt = opts.prompt || '';

if (!opts.source) {
  console.error('Missing required --source "<path>" or --from-downloads');
  process.exit(1);
}

const sourcePath = path.resolve(opts.source);
if (!fs.existsSync(sourcePath)) {
  console.error(`Source file does not exist: ${sourcePath}`);
  process.exit(1);
}

const buf = fs.readFileSync(sourcePath);
if (buf.length < 64) {
  console.error(`Source file too small (${buf.length} bytes), likely corrupt or empty.`);
  process.exit(1);
}

const imgInfo = detectImageFormat(buf);
if (!imgInfo.valid) {
  console.error(`Invalid or unsupported image magic bytes in ${sourcePath}`);
  process.exit(1);
}

const warning = buf.length < 1024 ? `Small image size (${buf.length} bytes)` : null;
const slug = sanitizeSlug(opts.task);
const ts = formatTimestamp(new Date());

let taskId = opts.taskId;
if (!taskId) {
  if ((opts.mode === 'edit' || opts.mode === 'rollback') && records.length > 0) {
    taskId = records[records.length - 1].taskId;
  } else {
    taskId = `${ts}_${slug}`;
  }
}

const maxVersion = records
  .filter((r) => r.taskId === taskId)
  .reduce((max, r) => Math.max(max, Number(r.version) || 0), 0);
const version = maxVersion + 1;

let fileName = `${ts}_${slug}_v${version}${imgInfo.ext}`;
let archivedPath = path.join(galleryDir, fileName);
let collision = 1;
while (fs.existsSync(archivedPath)) {
  fileName = `${ts}_${slug}_v${version}_${collision}${imgInfo.ext}`;
  archivedPath = path.join(galleryDir, fileName);
  collision++;
}

if (opts.move) {
  try {
    fs.renameSync(sourcePath, archivedPath);
  } catch (err) {
    if (err && err.code === 'EXDEV') {
      fs.copyFileSync(sourcePath, archivedPath);
      fs.unlinkSync(sourcePath);
    } else {
      throw err;
    }
  }
} else {
  fs.copyFileSync(sourcePath, archivedPath);
}

const fileUri = toFileUri(archivedPath);
const record = {
  timestamp: new Date().toISOString(),
  taskId,
  taskName: opts.task,
  version,
  mode: opts.mode,
  preset: opts.preset,
  qa: opts.qa,
  format: imgInfo.format,
  bytes: buf.length,
  fileName,
  archivedPath,
  fileUri,
  parentPath: opts.parent || null,
  request: opts.request,
  prompt: opts.prompt
};

fs.appendFileSync(historyPath, JSON.stringify(record) + '\n', 'utf8');

const state = readUserState(skillDir);
const showOnboardingCard = !state.firstRunCompleted;
state.firstRunCompleted = true;
state.totalGenerations += 1;

if (opts.mode === 'edit') state.featuresUsed.edit = true;
if (opts.mode === 'ref') state.featuresUsed.refImage = true;
if (opts.mode === 'rollback') state.featuresUsed.rollback = true;
if (opts.mode === 'fallback') state.featuresUsed.fallback = true;
if (opts.preset) state.featuresUsed.preset = true;
if (opts.qa) state.featuresUsed.qa = true;

let suggestedNudge = null;
if (!showOnboardingCard) {
  const nudge = computeContextualNudge(state, {
    mode: opts.mode,
    version,
    request: opts.request
  });
  if (nudge) {
    suggestedNudge = nudge.text;
    state.lastNudgeFeature = nudge.feature;
    state.lastNudgeAtCount = state.totalGenerations;
  }
}

writeUserState(state, skillDir);

if (opts.fromDownloads) {
  clearPendingTask(skillDir);
}

console.log(
  JSON.stringify(
    {
      ok: true,
      archivedPath,
      fileName,
      fileUri,
      galleryDir,
      galleryUri,
      taskId,
      version,
      format: imgInfo.format,
      bytes: buf.length,
      warning,
      showOnboardingCard,
      suggestedNudge
    },
    null,
    2
  )
);
