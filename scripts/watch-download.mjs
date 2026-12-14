import fs from 'node:fs';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import {
  getSkillDir,
  resolveDownloadsDir,
  writePendingTask,
  clearPendingTask,
  findLatestGeminiDownload,
  detectImageFormat
} from './lib.mjs';

function parseArgs(argv) {
  const opts = {
    task: 'ai-image',
    taskId: null,
    mode: 'new',
    preset: null,
    qa: false,
    request: '',
    prompt: '',
    parent: null,
    timeout: 300,
    lookback: 15,
    saveOnly: false
  };

  for (let i = 0; i < argv.length; i++) {
    const a = argv[i];
    if (a === '--task' && i + 1 < argv.length) opts.task = argv[++i];
    else if (a === '--task-id' && i + 1 < argv.length) opts.taskId = argv[++i];
    else if (a === '--mode' && i + 1 < argv.length) opts.mode = argv[++i];
    else if (a === '--preset' && i + 1 < argv.length) opts.preset = argv[++i];
    else if (a === '--qa' && i + 1 < argv.length) opts.qa = argv[++i] === 'true';
    else if (a === '--request' && i + 1 < argv.length) opts.request = argv[++i];
    else if (a === '--prompt' && i + 1 < argv.length) opts.prompt = argv[++i];
    else if (a === '--parent' && i + 1 < argv.length) opts.parent = argv[++i];
    else if (a === '--timeout' && i + 1 < argv.length) {
      opts.timeout = Number.parseInt(argv[++i], 10) || 300;
    } else if (a === '--lookback' && i + 1 < argv.length) {
      opts.lookback = Number.parseInt(argv[++i], 10) || 15;
    } else if (a === '--save-only') {
      opts.saveOnly = true;
    }
  }
  return opts;
}

const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

const opts = parseArgs(process.argv.slice(2));
const skillDir = getSkillDir();
const downloadsDir = resolveDownloadsDir(skillDir);
const sinceMs = Date.now() - opts.lookback * 1000;

const pendingTask = {
  createdAt: new Date().toISOString(),
  task: opts.task,
  taskId: opts.taskId,
  mode: opts.mode,
  preset: opts.preset,
  qa: opts.qa,
  request: opts.request,
  prompt: opts.prompt,
  parent: opts.parent,
  downloadsDir
};

writePendingTask(pendingTask, skillDir);

if (opts.saveOnly) {
  console.log(
    JSON.stringify(
      {
        ok: true,
        status: 'SAVED',
        downloadsDir,
        pendingTask
      },
      null,
      2
    )
  );
  process.exit(0);
}

const deadline = Date.now() + opts.timeout * 1000;
const archiveScript = path.join(skillDir, 'scripts', 'archive-image.mjs');

while (Date.now() <= deadline) {
  const match = findLatestGeminiDownload(downloadsDir, sinceMs);
  if (match && match.size >= 1024) {
    await sleep(500);
    if (fs.existsSync(match.fullPath)) {
      const stat2 = fs.statSync(match.fullPath);
      if (stat2.size === match.size && stat2.size >= 1024) {
        const buf = fs.readFileSync(match.fullPath);
        const info = detectImageFormat(buf);
        if (info.valid) {
          const archiveArgs = [
            archiveScript,
            '--source',
            match.fullPath,
            '--task',
            opts.task,
            '--mode',
            opts.mode,
            '--request',
            opts.request,
            '--prompt',
            opts.prompt,
            '--move'
          ];
          if (opts.taskId) archiveArgs.push('--task-id', opts.taskId);
          if (opts.preset) archiveArgs.push('--preset', opts.preset);
          if (opts.qa) archiveArgs.push('--qa', 'true');
          if (opts.parent) archiveArgs.push('--parent', opts.parent);

          const out = execFileSync(process.execPath, archiveArgs, {
            encoding: 'utf8'
          });
          clearPendingTask(skillDir);
          process.stdout.write(out);
          process.exit(0);
        }
      }
    }
  }
  await sleep(500);
}

console.log(
  JSON.stringify(
    {
      ok: false,
      status: 'TIMEOUT',
      message: '未在等待时间内检测到新下载的图片，如需归档可点击下载后回复「存图」。',
      downloadsDir
    },
    null,
    2
  )
);
process.exit(0);
