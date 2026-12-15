@echo off
setlocal
chcp 65001 >nul
node "%~dp0batch.cjs" %*
if not defined PLATE_NO_PAUSE pause
endlocal
