@echo off
setlocal DisableDelayedExpansion
chcp 65001 >nul
if "%~1"=="" (
  echo 请将一份填完的 13 列 TSV 表格拖到这个文件上。
  pause
  exit /b 1
)
node "%~dp0预填待核.cjs" "%~f1" "%~dpn1_待核.json"
if errorlevel 1 (
  echo 未生成工作稿，请检查上面的提示。
  pause
  exit /b 1
)
echo 在史料工坊中点「打开工作稿」，选择表格旁新生成的 _待核.json。
if "%~2"=="--check" exit /b 0
pause
