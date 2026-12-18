@echo off
chcp 65001 >nul
title 이지마케팅 카톡 링크
cd /d "%~dp0"
powershell -NoProfile -ExecutionPolicy Bypass -File "%~dp0tools\share.ps1"
echo.
pause
