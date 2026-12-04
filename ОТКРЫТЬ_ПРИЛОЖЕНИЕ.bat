@echo off
cd /d "%~dp0"
start "MONO LRC server" /min node serve.cjs
timeout /t 2 /nobreak >nul
start "" http://127.0.0.1:8765/
