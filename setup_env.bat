@echo off
chcp 65001 >nul 2>&1
setlocal
cd /d "%~dp0"
echo ================================
echo SiFli-Wiki 开发环境设置脚本
echo ================================
echo.

REM 检查Python是否安装
python -c "import sys; sys.exit(sys.version_info < (3, 11))" >nul 2>&1
if %errorlevel% neq 0 (
    echo 错误: 请先安装 Python 3.11 或更新版本并添加到 PATH
    echo 下载地址: https://www.python.org/downloads/windows/
    pause
    exit /b 1
)

echo 检测到 Python 版本:
python --version

echo.
echo 正在创建虚拟环境...
python -m venv venv
if %errorlevel% neq 0 (
    echo 错误: 虚拟环境创建失败
    pause
    exit /b 1
)

echo 正在激活虚拟环境...
call venv\Scripts\activate.bat

echo 正在升级 pip...
python -m pip install --upgrade pip -i https://mirrors.ustc.edu.cn/pypi/simple --trusted-host mirrors.ustc.edu.cn

echo 正在安装依赖包...
python -m pip install -r requirements.txt -i https://mirrors.ustc.edu.cn/pypi/simple --trusted-host mirrors.ustc.edu.cn
if %errorlevel% neq 0 (
    echo 错误: 依赖包安装失败
    pause
    exit /b 1
)

echo.
echo ================================
echo 环境设置完成！
echo ================================
echo.
echo 使用说明：
echo 1. 运行 start_dev.bat 启动开发服务器
echo 2. 运行 启动Wiki管理.bat 打开管理工作台
echo 3. 运行 同步英文.bat 检查或同步英文文档
echo.
pause
