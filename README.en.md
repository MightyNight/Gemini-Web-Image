[中文](README.md) | **English**

# Gemini-Web-Image

[![License](https://img.shields.io/github/license/MightyNight/Gemini-Web-Image)](LICENSE)
[![Release](https://img.shields.io/github/v/release/MightyNight/Gemini-Web-Image)](https://github.com/MightyNight/Gemini-Web-Image/releases/latest)
[![Platform](https://img.shields.io/badge/Platform-Windows%20%7C%20macOS%20%7C%20Linux-blue)](#)

> A standalone Antigravity Skill for AI image generation and local asset management: silently optimizes prompts, invokes Gemini Web via the official `/browser` subagent (`flash` model), lets you curate and click download on satisfactory results while a 0-token watcher automatically renames and archives them into your OS `AI图库` gallery with clickable `file:///` links, and supports same-thread iterative editing and version rollback.

## 💡 Why This Project

- **Pain Point**: Using pay-per-image APIs adds extra billing, while manually switching to Gemini Web breaks your workflow—prompts must be rewritten by hand, downloads pile up with random filenames, and multi-turn edits easily lose consistency or overwrite earlier versions.
- **Key Difference**: `Gemini-Web-Image` leverages your existing Gemini Web subscription through Antigravity's official `/browser` subagent on the lightweight `flash` model. It uses a "render-and-pause → curate-and-download → 0-token auto-archive" design: avoiding built-in webview download permission interruptions and keeping unwanted drafts out of your gallery, while automatically validating magic bytes, renaming, and archiving approved images into `Pictures/AI图库`.

## ✨ Key Features

- **Dual-Trigger Silent Workflow**: `生图 <description>` silently crafts a structured prompt and starts a fresh Gemini Web thread; `改图 <feedback>` reuses the open thread with delta-edit instructions to preserve subject consistency.
- **Unified Local Gallery (`AI图库`)**: Automatically resolves your OS Pictures folder, creates `AI图库`, archives originals as `YYYYMMDD-HHMMSS_<task>_v<N>.<ext>`, tracks metadata in `_index/history.jsonl`, and returns clickable `file:///` links.
- **Image-to-Image & Version Rollback**: Reference local images (`生图 参考 <local_path> <request>`) or roll back to any archived version (`改图 回到 vN <new_edit>`) to branch cleanly in a fresh thread.
- **8 Built-In Style Presets & Optional Auto-QA**: Includes presets for WeChat covers, Xiaohongshu, App icons, PPT slides, posters, and product photos (`生图预设`), plus optional post-download visual inspection (`开启质检`).
- **Plugin Self-Check & Progressive Onboarding**: Automatically checks for `Gemini-web-in-Antigravity` on first run (with one-click silent install and clear manual fallback instructions), displays a one-time quick-start card after your first image, and offers non-intrusive contextual tips afterward.

## 📋 Prerequisites

- **Antigravity Desktop** (with built-in `/browser` subagent)
- **Node.js >= 18** (for 0-token preflight and gallery archiving scripts)
- **Google Account** with access to [Gemini Web](https://gemini.google.com) (and `https://gemini.google.com` allowed under `Settings -> Browser -> Browser Actuation Rules`)

## 🚀 Installation

### Option 1: One-Line Online Install

```powershell
# Windows (PowerShell)
irm https://raw.githubusercontent.com/MightyNight/Gemini-Web-Image/main/install.ps1 | iex
```

```bash
# macOS / Linux
curl -fsSL https://raw.githubusercontent.com/MightyNight/Gemini-Web-Image/main/install.sh | bash
```

### Option 2: Offline Release Package

Download `Gemini-Web-Image-vX.Y.Z.zip` and `SHA256SUMS.txt` from [GitHub Releases](https://github.com/MightyNight/Gemini-Web-Image/releases/latest), verify the checksum, and extract:
- **Windows**: Run `install.bat` inside the extracted folder to install to `%USERPROFILE%\.gemini\config\skills\gemini-web-image`.
- **macOS / Linux**: Rename the extracted directory to `gemini-web-image` and place it under `~/.gemini/config/skills/`.

### Option 3: Manual Clone

```bash
git clone https://github.com/MightyNight/Gemini-Web-Image.git ~/.gemini/config/skills/gemini-web-image
```

## 📖 Usage

| Trigger / Command | Behavior |
| :--- | :--- |
| `生图 <description>` | Silently optimizes the prompt, opens a new Gemini Web chat, and archives the full-size image |
| `生图 参考 <path> <request>` | Stages and uploads a local reference image for image-to-image generation |
| `改图 <feedback>` | Sends a delta edit in the same Gemini Web thread to keep subject & style consistent |
| `改图 回到 vN <new_edit>` | Looks up archived `vN` and branches from it in a fresh chat thread |
| `存图` / `已下载` | Fallback command to archive the latest downloaded image if the 5-minute watcher timed out |
| `生图预设` | Lists the 8 built-in aspect-ratio & style presets |
| `开启质检` | Runs a visual self-check via `read_file` after download and retries once if defects appear |
| `AI图库` | Lists recent archived images and returns a clickable `AI图库` folder link |
| `生图帮助` / `关闭生图提示` | Displays the quick-reference card or mutes contextual tips |
| `切换内置生图` | Falls back to Antigravity's built-in `image-generator` while still archiving to `AI图库` |

## 📁 Project Structure

```text
gemini-web-image/
├── SKILL.md                          # Core intent router, 5-stage pipeline & guardrails
├── scripts/
│   ├── lib.mjs                       # OS Pictures path resolver, magic-byte check, state helpers
│   ├── preflight.mjs                 # Plugin self-check & gallery initialization
│   ├── install-plugin.mjs            # Silent installer for Gemini-web-in-Antigravity
│   ├── watch-download.mjs            # 0-token one-shot download watcher & auto-archiver
│   ├── archive-image.mjs             # Naming, archiving, version index & smart nudges
│   └── pack-release.mjs              # Local release ZIP & SHA256 generator
├── references/
│   ├── presets.json                  # 8 curated aspect-ratio & style presets
│   ├── prompt-formula.md             # Silent prompt, ref-image & delta-edit formulas
│   └── browser-delegation.md         # Standard /browser subagent delegation templates
├── install.ps1 / install.sh / install.bat
├── README.md / README.en.md
├── CHANGELOG.md / SECURITY.md / LICENSE
└── .github/workflows/release.yml
```

## ❓ FAQ

- **What if I see `NEED_LOGIN` or `BLOCKED`?**
  Add `https://gemini.google.com` as **Allow** in Antigravity `Settings -> Browser -> Browser Actuation Rules`. If a Google login page appears, sign in manually in the browser pane and reply `"已登录，继续"` (or `"Signed in, continue"`).
- **Is `Gemini-web-in-Antigravity` strictly required?**
  No. On first run, the skill checks for it and attempts a silent install; if installation fails due to network limits, clear manual steps are shown and the skill works standalone via Antigravity's built-in `/browser`.
- **Why click Download manually instead of fully unattended downloading?**
  Antigravity's built-in webview enforces interactive download permission prompts. Stopping after rendering and letting you click Download when satisfied avoids permission interruptions and ensures only curated images enter `AI图库` while `watch-download.mjs` handles renaming and archiving automatically.
- **Where are generated images saved?**
  Inside `<System Pictures>/AI图库` with an `_index/history.jsonl` metadata log storing timestamps, versions, and prompts.

## 📄 License

Licensed under the [MIT](LICENSE) License.
