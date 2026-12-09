@echo off
title Kanakku AI
powershell -NoProfile -ExecutionPolicy Bypass -File "%~dp0app\desktop\start-windows.ps1"
if errorlevel 1 pause
