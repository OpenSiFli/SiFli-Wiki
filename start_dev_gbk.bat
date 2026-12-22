@echo off
setlocal
rem ASCII wrapper for consoles starting in code page 936.
call "%~dp0start_dev.bat"
exit /b %errorlevel%
