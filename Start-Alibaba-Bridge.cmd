@echo off
setlocal
powershell.exe -NoLogo -NoProfile -ExecutionPolicy Bypass -File "%~dp0alibaba-bridge.ps1"
if errorlevel 1 echo Alibaba Model Studio bridge stopped with an error.
echo Close this window to stop the local bridge.
pause
