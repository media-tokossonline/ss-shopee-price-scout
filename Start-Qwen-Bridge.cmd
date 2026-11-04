@echo off
setlocal
powershell.exe -NoLogo -NoProfile -ExecutionPolicy Bypass -File "%~dp0alibaba-bridge.ps1"
if errorlevel 1 echo Alibaba Model Studio bridge berhenti dengan error.
echo Tutup jendela bridge untuk menghentikannya.
pause
