**中文** | [English](README.en.md)

# Gemini-Web-Image

[![License](https://img.shields.io/github/license/MightyNight/Gemini-Web-Image)](LICENSE)
[![Release](https://img.shields.io/github/v/release/MightyNight/Gemini-Web-Image)](https://github.com/MightyNight/Gemini-Web-Image/releases/latest)
[![Platform](https://img.shields.io/badge/Platform-Windows%20%7C%20macOS%20%7C%20Linux-blue)](#)

> 面向 Google Antigravity 的独立 AI 生图与图库管理 Skill：通过官方 `/browser` 子代理（低耗 `flash` 模型）调用网页端 Gemini 静默生图，出图后人工把关点击下载即自动监听重命名归档至系统「AI图库」，并支持同线程连续 `改图` 与版本回滚。

## 💡 项目初衷

- **痛点背景**：在本地 AI 对话中生图时，直接调用生图 API 往往会产生额外按量计费；而手动切换网页端 Gemini 生图又存在「提示词反复手写、图片散落在临时下载目录、多轮修改易破坏原图主体、缺少版本回溯」等割裂体验。
- **方案差异**：本 Skill 复用你已有的 Gemini Web 个人订阅额度（零额外生图 API 费用），严格通过 Antigravity 官方受控 `/browser` 子代理在 `flash` 模型上运行；采用「AI 出图即停 + 人工看图把关 + 点击下载自动监听归档」设计，既绕开内置浏览器的下载确认拦截、防止废稿污染图库，又配合 0-Token 本地脚本自动校验魔数、重命名并汇总至 `AI图库`，直接返回可点击直达的 `file:///` 链接。

## ✨ 核心特性

- **双触发词静默闭环**：输入 `生图 <描述>` 自动优化提示词并新开对话生成；输入 `改图 <意见>` 复用原对话线程精准增量微调，保持主体与画风一致。
- **统一本地资产库（AI图库）**：自动解析系统「图片 / Pictures」目录创建 `AI图库`，按 `YYYYMMDD-HHMMSS_<任务名>_v<N>.<ext>` 规范归档原图并维护 `_index/history.jsonl` 索引，回复即附带图片与目录直达链接。
- **图生图与版本回滚**：支持 `生图 参考 <本地图片路径> <要求>` 垫图创作，以及 `改图 回到 vN <新意见>` 基于早期版本重新分支迭代。
- **内置风格预设与可选质检**：自带公众号封面、小红书、App 图标、PPT 配图等 8 套常用预设（`生图预设`）；支持 `开启质检` 在下载后自动审图排查错别字或局部畸形。
- **首次插件自检与渐进引导**：首次触发自动检测 `Gemini-web-in-Antigravity` 插件状态（支持一键静默安装与失败后明文手动引导）；首图附带一次性「速览卡」，后续仅按场景触发单行小贴士，不刷屏。

## 📋 前置要求

- **Antigravity 桌面端**（内置 `/browser` 子代理能力）
- **Node.js >= 18**（用于运行 0-Token 预检与图库归档脚本）
- **可用的 Google 账号**（可正常访问 [Gemini Web](https://gemini.google.com)，并在 Antigravity `Settings -> Browser -> Browser Actuation Rules` 放行 `https://gemini.google.com`）

## 🚀 安装方式

### 方式一：一键在线安装

```powershell
# Windows (PowerShell)
irm https://raw.githubusercontent.com/MightyNight/Gemini-Web-Image/main/install.ps1 | iex
```

```bash
# macOS / Linux
curl -fsSL https://raw.githubusercontent.com/MightyNight/Gemini-Web-Image/main/install.sh | bash
```

### 方式二：Release 离线包

前往 [GitHub Releases](https://github.com/MightyNight/Gemini-Web-Image/releases/latest) 下载 `Gemini-Web-Image-vX.Y.Z.zip` 与 `SHA256SUMS.txt` 校验后解压：
- **Windows**：双击解压目录内的 `install.bat` 即可自动安装到 `%USERPROFILE%\.gemini\config\skills\gemini-web-image`。
- **macOS / Linux**：将解压目录重命名为 `gemini-web-image` 并放入 `~/.gemini/config/skills/`。

### 方式三：手动克隆

```bash
git clone https://github.com/MightyNight/Gemini-Web-Image.git ~/.gemini/config/skills/gemini-web-image
```

## 📖 使用说明

| 指令 / 触发词 | 说明 |
| :--- | :--- |
| `生图 <画面描述>` | 静默优化提示词，新开 Gemini Web 对话生成原图并归档至 `AI图库` |
| `生图 参考 <本地图片路径> <要求>` | 上传本地参考图作为底图进行风格迁移、换背景或重绘 |
| `改图 <修改意见>` | 在当前对话线程上发送增量修改指令，保持原图主体一致 |
| `改图 回到 vN <新修改意见>` | 查回历史第 `vN` 版原图并新开线程重新分支修改 |
| `存图` / `已下载` | 若下载超过 5 分钟监听超时，补录归档下载目录最新图片 |
| `生图预设` | 查看内置的 8 套高频尺寸与画风模板（可直接说 `生图 按公众号封面 ...`） |
| `开启质检` | 要求本轮下载后先自动审图检查文字与主体完整性，有硬伤自动重绘 1 次 |
| `AI图库` | 列出最近生成的图片记录并返回 `AI图库` 文件夹直达链接 |
| `生图帮助` / `关闭生图提示` | 随时查看完整指令速查卡，或静音后续单行小贴士 |
| `切换内置生图` | 临时降级改用 Antigravity 内置生图工具（同样归档至 `AI图库`） |

## 📁 目录结构

```text
gemini-web-image/
├── SKILL.md                          # 核心触发路由、5 阶段闭环与合规规范
├── scripts/
│   ├── lib.mjs                       # 跨平台图片目录解析、魔数校验、状态管理
│   ├── preflight.mjs                 # 插件自检与图库初始化脚本
│   ├── install-plugin.mjs            # Gemini-web-in-Antigravity 自动安装脚本
│   ├── watch-download.mjs            # 0-Token 一次性下载目录监听与自动归档脚本
│   ├── archive-image.mjs             # 原图命名归档、版本索引与场景提示引擎
│   └── pack-release.mjs              # 本地离线包与 SHA256 生成脚本
├── references/
│   ├── presets.json                  # 8 套常用生图尺寸与画风预设
│   ├── prompt-formula.md             # 静默优化、垫图与增量改图提示词规范
│   └── browser-delegation.md         # /browser 子代理标准委派指令模板
├── install.ps1 / install.sh / install.bat
├── README.md / README.en.md
├── CHANGELOG.md / SECURITY.md / LICENSE
└── .github/workflows/release.yml
```

## ❓ 常见问题 (FAQ)

- **提示 `NEED_LOGIN` 或 `BLOCKED` 怎么办？**
  在 Antigravity `Settings -> Browser -> Browser Actuation Rules` 的 **Execute URLs** 中添加 `https://gemini.google.com` 为 **Allow**；遇到登录页时在内置浏览器面板手动登录 Google 账号后回复「已登录，继续」即可。
- **必须先安装 `Gemini-web-in-Antigravity` 插件吗？**
  不一定。首次运行会自动尝试静默安装该插件；即便在网络受限环境下安装失败，Skill 也会给出明文引导，仅靠 Antigravity 内置 `/browser` 即可独立完成全部生图与归档流程。
- **为什么需要自己在网页点一下下载，而不是全自动下载？**
  Antigravity 内置浏览器对网页下载强制弹出权限确认框；采用「AI 出图即停 → 满意后手点下载 → `watch-download.mjs` 自动监听重命名归档」既能彻底避开弹窗中断，又能确保只有你满意的成品图才会进入 `AI图库`，不留废稿。
- **生成的图片存在哪里？**
  默认保存在系统「图片 / Pictures」目录下的 `AI图库` 文件夹中（如 Windows 下通常为 `Pictures\AI图库`），并附带 `_index/history.jsonl` 记录每张图的版本号与优化提示词。

## 📄 开源协议

基于 [MIT](LICENSE) 协议开源。
