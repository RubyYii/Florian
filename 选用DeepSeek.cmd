@echo off
chcp 65001 >nul
cd /d "%~dp0"
where node.exe >nul 2>nul
if errorlevel 1 (
 echo 需要 Node.js 22 或更新版。请查看使用帮助，也可双击打开工坊.html 离线使用。
 pause
 exit /b 1
)
node.exe -e "if(Number(process.versions.node.split('.')[0])<22)process.exit(1)"
if errorlevel 1 (
 echo 请更新至 Node.js 22 或更新版。
 pause
 exit /b 1
)
node.exe "tools\assistant.cjs" --deepseek
if errorlevel 1 pause
