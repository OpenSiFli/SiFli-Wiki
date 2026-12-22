@echo off
setlocal
chcp 65001 > nul
cd /d "%~dp0" || exit /b 1
set "branch="
for /f "delims=" %%B in ('git branch --show-current') do set "branch=%%B"
if not "%branch%"=="dev" (
    echo 此脚本仅用于 dev 分支。请先核对工作区并切换到 dev，验收后再手动处理 main 和 PR。
    pause
    exit /b 1
)
echo ================================
echo 提交开发分支并推送到 origin/dev
echo ================================
git remote get-url --push origin || exit /b 1
echo.

REM 激活虚拟环境
if exist "venv\Scripts\activate.bat" (
    call venv\Scripts\activate.bat
) else (
    echo 警告: 虚拟环境未找到，请先运行 setup_env.bat
    echo.
)

REM 检查 Git 状态
echo 1. 检查当前 Git 状态...
git status
echo.

REM 询问是否继续
set "continue="
set /p continue="是否继续提交？(y/N): "
if /i not "%continue%"=="y" (
    echo 操作已取消
    pause
    exit /b 0
)

echo.
echo 2. 添加文件到暂存区...

REM 包含共享的 WikiAdmin 源文件和测试，私有数据与备份继续由 .gitignore 排除
git add -- source/ AI-Doc/WikiAdmin/ scripts/ "*.bat" requirements.txt "README*.md" || exit /b 1

REM 检查是否有文件被添加
git diff --cached --quiet
if %errorlevel% equ 0 (
    echo.
    echo 没有文件需要提交
    pause
    exit /b 0
)

echo.
echo 3. 查看将要提交的更改...
git diff --cached --stat
git diff --cached --check || exit /b 1
echo.

REM 获取提交消息
set "commit_message="
set /p commit_message="请输入提交消息: "
if "%commit_message%"=="" (
    set commit_message=更新文档
)

echo.
echo 4. 提交更改...
git commit -m "%commit_message%"

if %errorlevel% neq 0 (
    echo 提交失败！
    pause
    exit /b 1
)

echo    ✓ 提交成功

echo.
echo 5. 推送到 origin/dev...
git push --set-upstream origin dev

if %errorlevel% neq 0 (
    echo 推送失败！请检查网络连接或权限设置
    echo.
    echo 可能的解决方案：
    echo - 检查网络连接
    echo - 确认 GitHub 访问权限
    echo - 手动运行 git push --set-upstream origin dev
    pause
    exit /b 1
)

echo    ✓ 推送成功！

echo.
echo ================================
echo 已推送开发分支 origin/dev。
echo 验收后再由维护者更新 main 并提交上游 PR。
echo ================================
echo.
pause
