# Changelog

## v1.1.0 (2026-12-14)

- 升级为「人工看图把关 + 0-Token 自动监听归档」闭环（Route C）：`browser` 子代理出图即停（不再触发内置浏览器下载权限弹窗），废图不落库，满意后点击下载即可自动重命名归档。
- 新增 `scripts/watch-download.mjs`：一次性后台守候系统下载目录（默认 300 秒超时），检测到新下载的 `Gemini_Generated_Image*` 文件写入稳定且通过魔数校验后自动移入 `AI图库` 并唤醒对话推送 `file:///` 链接。
- 新增 `存图` / `已下载` 兜底口令与 `archive-image.mjs --from-downloads`：支持在监听超时后手动补录归档，自动读取 `.state/pending-task.json` 保留任务名与优化提示词。
- 修复 `archive-image.mjs` 在 Windows 下跨盘符（如 `C:` → `D:`）使用 `--move` 触发 `EXDEV` 报错的问题（自动降级为 copy + unlink）。
- `preflight.mjs` 与 `lib.mjs` 新增系统 `Downloads` 目录自动解析（`resolveDownloadsDir`）。

## v1.0.0 (2026-12-05)

- 独立 Antigravity Skill：`生图`（文生图 / 图生图）与 `改图`（同线程增量微调 & `改图 回到 vN` 回滚重分支）双触发词静默闭环。
- 自动定位系统图片目录创建统一 `AI图库`，按时间戳与任务名规范重命名归档并写入 `_index/history.jsonl` 版本索引，直接返回可点击 `file:///` 链接。
- 首次运行自动检测 `Gemini-web-in-Antigravity` 插件状态，支持一键静默安装及失败后明文手动配置 Browser 白名单兜底。
- 内置 8 套高频风格预设（`生图预设`）、可选视觉自检（`开启质检`）、双通道容错降级（`切换内置生图`）及「首次速览卡 + 场景冷却小贴士」渐进引导体系。
- 提供 Windows / macOS / Linux 一键安装脚本、离线包安装脚本与 GitHub Actions 自动发版流水线。
