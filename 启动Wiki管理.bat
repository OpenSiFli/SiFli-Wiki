@echo off
setlocal
chcp 65001 >nul
cd /d "%~dp0"
if not exist "venv\Scripts\python.exe" (
    echo 未找到 Python 环境，请先运行 setup_env.bat。
    pause
    exit /b 1
)
"venv\Scripts\python.exe" -B -X utf8 "AI-Doc\WikiAdmin\admin.py" --open-browser
set "WIKI_RESULT=%ERRORLEVEL%"
if errorlevel 1 pause
exit /b %WIKI_RESULT%
