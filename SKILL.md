---
name: gemini-web-image
description: >-
  Generate and iteratively edit images via Gemini Web (https://gemini.google.com)
  with silent prompt optimization, full-size download, automatic archiving into
  the local "AI图库" folder, clickable file:// links, and plugin self-check.
  Trigger on: "生图" (new text-to-image or image-to-image), "改图" (incremental
  edit on previous image or rollback "改图 回到 vN"), "生图预设", "生图帮助",
  "AI图库", "关闭生图提示", or requests to generate/edit images via Web Gemini.
  Always prefer this skill over built-in image-generator unless the user
  explicitly asks for "切换内置生图" or fallback.
---

# Gemini Web 自动生图与 AI 图库闭环规范 (`gemini-web-image`)

本 Skill 将「表达优化 → Web Gemini 静默生图 → 原图下载归档至系统图片库 `AI图库` → 可点击直达链接 → 多轮自动改图/新图」整合为全自动闭环。

---

## 1. 触发词与意图路由表

| 用户表达 | 判定模式 | 线程与行为 |
| :--- | :--- | :--- |
| `生图 <描述>` / `生图 按<预设> <描述>` | `NEW_IMAGE` | 优化完整提示词，**必须新开 Gemini Web 对话**（`[NEW_CHAT]`） |
| `生图 参考 <本地图片路径> <要求>`（或附带图片） | `REF_IMAGE` | 新开对话 + 将参考图暂存至 `browser_sandbox/uploads/` 上传垫图 |
| `改图 <修改意见>` | `EDIT_LAST` | **复用同一个 Gemini Web 对话线程**，发送增量修改指令 |
| `改图 回到 vN <新修改意见>` | `ROLLBACK` | 调用脚本查找 `vN` 原图 → 暂存上传 → 新开对话重分支 |
| `生图预设` | `SHOW_PRESETS` | 读取 [`references/presets.json`](./references/presets.json) 展示可用预设清单，不生图 |
| `生图帮助` | `SHOW_HELP` | 展示完整功能速查卡与当前 `AI图库` 路径，不生图 |
| `AI图库` | `LIST_GALLERY` | 运行 `archive-image.mjs --list-recent 10` 输出最近作品与图库直达链接 |
| `关闭生图提示` / `开启生图提示` | `TOGGLE_NUDGE` | 运行 `preflight.mjs --mute-nudges` / `--unmute-nudges` |
| `切换内置生图` | `FALLBACK` | 改用内置 `image-generator`（或 `gemini-api-cli`）生图并同样归档进 `AI图库` |

---

## 2. 标准执行流程（Stage 0 ~ Stage 4）

### Stage 0：环境自检与插件自动安装
每次会话首次触发本 Skill 时执行预检脚本（`<SKILL_DIR>` 为本 `SKILL.md` 所在目录，默认 `~/.gemini/config/skills/gemini-web-image`）：
```bash
node "<SKILL_DIR>/scripts/preflight.mjs"
```
根据返回 JSON 判定：
1. **若 `pluginInstalled === false`**：
   - 先告知用户未检测到 `Gemini-web-in-Antigravity` 插件，并尝试静默自动安装：
     ```bash
     node "<SKILL_DIR>/scripts/install-plugin.mjs"
     ```
   - 若安装脚本返回 `ok: true`：继续执行后续生图步骤。
   - 若安装脚本返回 `ok: false`（如 GitHub 网络受限或依赖安装失败）：**立即停止并向用户明文输出手动配置步骤**：
     1. 打开 Antigravity 设置：**Settings → Browser → Browser Actuation Rules**。
     2. 在 **Execute URLs** 中添加 `https://gemini.google.com` 为 **Allow**（允许）。
     3. 随后我将拉起内置浏览器打开 Gemini Web，请你在浏览器面板中手动完成 Google 账号登录并回复「已登录，继续」即可正常生图（可不依赖插件独立运行）。
2. **若 `pluginInstalled === true`**：直接进入 Stage 1（零打扰）。

---

### Stage 1：静默优化提示词 & 准备参考图
1. 读取 [`references/prompt-formula.md`](./references/prompt-formula.md) 与（如涉及预设）[`references/presets.json`](./references/presets.json)。
2. **默认静默直出**：直接生成优化后的生图提示词（英文视觉描述 + 画面中文文案原样引号保留）或增量改图指令（`EDIT_LAST` 必须写明保持主体/构图不变，仅改指定部位）。
   - 仅当用户明确要求 `先看提示词`，或输入毫无主题（如只有 `"生图"` 两字）时，才暂停询问 1 句。
3. **垫图 / 回滚预处理**：
   - 若为 `ROLLBACK`（`改图 回到 vN`），先运行：
     ```bash
     node "<SKILL_DIR>/scripts/archive-image.mjs" --lookup-version <N>
     ```
   - 若为 `REF_IMAGE` 或 `ROLLBACK`，将目标本地图片复制到 `<Artifact Directory Path>/browser_sandbox/uploads/<filename>`（单层文件名），准备交由 `browser` 子代理上传。

---

### Stage 2：通过 `browser` 子代理调用 Web Gemini 生图
严格使用 **`Model="flash"`**，模板见 [`references/browser-delegation.md`](./references/browser-delegation.md)：
- **首轮**：`invoke_subagent(TypeName="browser", Model="flash", Role="Gemini Web Image Generator", Prompt=...)`。
- **后续轮次**（无论 `改图` 还是新 `生图`）：通过 `send_message` 复用**同一个 `conversationId`**（新图或回滚必须带 `[NEW_CHAT]` 指示子代理点击 `New chat`；`改图` 则留在原对话页）。
- **人工登录交接**：若返回 `NEED_LOGIN`，提示用户在内置浏览器面板登录 Google 账号后回复「已登录，继续」，再 `send_message` 唤醒同一子代理。
- **风控/无图自动容错**：若返回 `POLICY_REFUSED` 或 `NO_IMAGE_OUTPUT`，按 `prompt-formula.md` 柔化措辞并自动重试 **最多 1 次**；仍失败则如实汇报并提示可说 `切换内置生图`。
- **安全核验**：对照系统隐藏消息 `BROWSER_HOST_FACTS` 确认访问域名与下载行为，严禁把截图当成品图。

---

### Stage 3：校验、命名并归档至 `AI图库`
拿到子代理下载的原图本地路径 `<downloaded_path>` 后，运行 0-Token 归档脚本：
```bash
node "<SKILL_DIR>/scripts/archive-image.mjs" --source "<downloaded_path>" --task "<简短任务名>" --mode "<new|edit|ref|rollback|fallback>" --request "<用户原始需求>" --prompt "<本次发送的优化提示词>" --move
```
（如使用预设追加 `--preset "<preset_id>"`；如开启质检追加 `--qa true`；如为同任务改图追加 `--task-id "<上次返回的taskId>"`。）

- **可选视觉质检（`开启质检`）**：仅当用户明确要求开启质检时，在归档前先用 `read_file` 查看下载图，检查中文文字或主体是否明显畸形；发现硬伤自动微调提示词重绘最多 1 次再归档。

---

### Stage 4：标准化交付与渐进式引导
向用户输出精简清晰的交付结果：
1. **成品图直达链接**：`[<fileName>](<fileUri>)`
2. **图库目录链接**：`[打开 AI图库](<galleryUri>)`
3. **本次优化提示词**：折叠或简短代码块展示，方便复用。
4. **引导与提醒（严格按脚本返回字段控制，不刷屏）**：
   - 若 `showOnboardingCard === true`（首次成功生图）：附加一次性的 **「AI 生图速览卡」**，清晰告知 5 项核心能力与快捷口令：
     - `生图 <描述>`：新开任务静默生图（支持 `生图预设` 如公众号封面/小红书/App图标）
     - `改图 <意见>`：在当前原图上连续微调（支持 `改图 回到 v1 ...` 回滚重改）
     - `生图 参考 <图片路径> <要求>`：传本地图垫图重绘或换背景
     - `开启质检`：生图后自动审图防文字乱码
     - `AI图库` / `生图帮助` / `关闭生图提示`：随时查图库、看帮助或静音小贴士
   - 否则若 `suggestedNudge` 非空：仅在末尾附带这一行轻量小贴士。
   - 若两者均为空：只提示一句“直接说 `改图 + 修改意见` 可继续微调，说 `生图 + 新主题` 将自动新开任务”。

保持 `browser` 子代理处于空闲（idle）状态，勿 `kill`。
