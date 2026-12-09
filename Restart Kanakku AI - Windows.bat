@echo off
title Restart Kanakku AI
powershell -NoProfile -ExecutionPolicy Bypass -File "%~dp0app\desktop\control.ps1" -Action restart
powershell -NoProfile -ExecutionPolicy Bypass -File "%~dp0app\desktop\start-windows.ps1"
