@echo off
setlocal
if "%~1"=="" (
  node "%~dp0scripts\sync-env.mjs" --apply
) else (
  node "%~dp0scripts\sync-env.mjs" %*
)
