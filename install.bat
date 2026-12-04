@echo off
chcp 65001 >nul
setlocal EnableExtensions

set "SRC_DIR=%~dp0"
if "%SRC_DIR:~-1%"=="\" set "SRC_DIR=%SRC_DIR:~0,-1%"
set "TARGET_DIR=%USERPROFILE%\.gemini\config\skills\gemini-web-image"

echo ========================================================
echo    Gemini-Web-Image Offline Installer
echo ========================================================
echo Source: %SRC_DIR%
echo Target: %TARGET_DIR%

if not exist "%SRC_DIR%\SKILL.md" goto :ERR_NO_SKILL

if not exist "%USERPROFILE%\.gemini\config\skills" (
  mkdir "%USERPROFILE%\.gemini\config\skills"
  if errorlevel 1 goto :ERR_MKDIR
)

if exist "%TARGET_DIR%" (
  echo [1/2] Removing previous installation...
  rmdir /s /q "%TARGET_DIR%"
  if errorlevel 1 goto :ERR_RMDIR
)

echo [2/2] Copying skill files...
xcopy "%SRC_DIR%" "%TARGET_DIR%\" /E /I /H /Y /Q >nul
if errorlevel 1 goto :ERR_COPY

if not exist "%TARGET_DIR%\SKILL.md" goto :ERR_VERIFY

echo.
echo [OK] Installed successfully to: %TARGET_DIR%
pause
exit /b 0

:ERR_NO_SKILL
echo [ERROR] SKILL.md not found in current folder. Please run from extracted skill directory.
pause
exit /b 1

:ERR_MKDIR
echo [ERROR] Failed to create target parent directory.
pause
exit /b 1

:ERR_RMDIR
echo [ERROR] Failed to remove existing installation at %TARGET_DIR%.
pause
exit /b 1

:ERR_COPY
echo [ERROR] Failed to copy files to %TARGET_DIR%.
pause
exit /b 1

:ERR_VERIFY
echo [ERROR] Verification failed: SKILL.md missing after copy.
pause
exit /b 1
