@echo off
title Stop Kanakku AI
powershell -NoProfile -ExecutionPolicy Bypass -File "%~dp0app\desktop\control.ps1" -Action stop
echo   Kanakku AI stopped.
timeout /t 2 >nul
