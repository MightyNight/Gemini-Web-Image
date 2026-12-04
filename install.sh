#!/usr/bin/env bash
set -euo pipefail

TARGET_DIR="$HOME/.gemini/config/skills/gemini-web-image"
while [ "$#" -gt 0 ]; do
  case "$1" in
    --dir)
      TARGET_DIR="$2"
      shift 2
      ;;
    *)
      shift
      ;;
  esac
done

REPO_URL="https://github.com/MightyNight/Gemini-Web-Image.git"
TAR_URL="https://github.com/MightyNight/Gemini-Web-Image/archive/refs/heads/main.tar.gz"

echo "========================================================"
echo "   Installing Gemini-Web-Image Skill"
echo "========================================================"
echo "Target: $TARGET_DIR"

mkdir -p "$(dirname "$TARGET_DIR")"

if command -v git >/dev/null 2>&1; then
  if [ -d "$TARGET_DIR/.git" ]; then
    echo "[1/2] Updating existing repository via git pull..."
    git -C "$TARGET_DIR" pull --ff-only
  else
    if [ -d "$TARGET_DIR" ]; then
      BACKUP="${TARGET_DIR}.bak-$(date +%Y%m%d%H%M%S)"
      echo "[1/2] Backing up existing directory to $BACKUP ..."
      mv "$TARGET_DIR" "$BACKUP"
    fi
    echo "[1/2] Cloning repository..."
    git clone "$REPO_URL" "$TARGET_DIR"
  fi
else
  echo "[1/2] git not found, downloading archive from GitHub..."
  TMP_DIR="$(mktemp -d)"
  trap 'rm -rf "$TMP_DIR"' EXIT
  curl -fsSL "$TAR_URL" -o "$TMP_DIR/main.tar.gz"
  tar -xzf "$TMP_DIR/main.tar.gz" -C "$TMP_DIR"
  rm -rf "$TARGET_DIR"
  EXTRACTED_DIR="$TMP_DIR/Gemini-Web-Image-main"
  if [ ! -d "$EXTRACTED_DIR" ]; then
    EXTRACTED_DIR="$(find "$TMP_DIR" -maxdepth 1 -mindepth 1 -type d | head -n 1)"
  fi
  mv "$EXTRACTED_DIR" "$TARGET_DIR"
fi

chmod +x "$TARGET_DIR/install.sh" 2>/dev/null || true

if [ -f "$TARGET_DIR/SKILL.md" ]; then
  echo "[2/2] ✅ Installed successfully to: $TARGET_DIR"
else
  echo "[2/2] ❌ Installation verification failed: SKILL.md not found."
  exit 1
fi
