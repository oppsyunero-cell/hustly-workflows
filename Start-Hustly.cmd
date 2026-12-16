@echo off
cd /d "%~dp0"
echo Open http://127.0.0.1:4173 in your browser after startup.
echo Press Ctrl+C to stop.
node --env-file-if-exists=.env server.js
if errorlevel 1 pause
