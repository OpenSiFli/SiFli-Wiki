@echo off
setlocal
chcp 65001 >nul
cd /d "%~dp0"
set "WIKI_PY=python"
if exist "%~dp0venv\Scripts\python.exe" set "WIKI_PY=%~dp0venv\Scripts\python.exe"
if "%~1"=="" (
    "%WIKI_PY%" -B -X utf8 "%~dp0AI-Doc\WikiSync\sync.py" menu
) else (
    "%WIKI_PY%" -B -X utf8 "%~dp0AI-Doc\WikiSync\sync.py" %*
)
set "WIKI_RESULT=%ERRORLEVEL%"
if "%~1"=="" pause
exit /b %WIKI_RESULT%
