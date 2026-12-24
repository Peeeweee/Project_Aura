@echo off
title Uninstall Aura
color 0B
echo ========================================================
echo               AURA — Complete Uninstaller
echo ========================================================
echo.

echo [1/4] Stopping Aura if running...
taskkill /F /IM Aura.exe >nul 2>&1

echo [2/4] Running Aura uninstaller (if installed)...
set "FOUND_UNINST=0"
if exist "%LOCALAPPDATA%\Programs\aura\Uninstall Aura.exe" (
  "%LOCALAPPDATA%\Programs\aura\Uninstall Aura.exe" /S
  set "FOUND_UNINST=1"
)
if exist "%ProgramFiles%\Aura\Uninstall Aura.exe" (
  "%ProgramFiles%\Aura\Uninstall Aura.exe" /S
  set "FOUND_UNINST=1"
)
if exist "%LOCALAPPDATA%\Programs\Aura\Uninstall Aura.exe" (
  "%LOCALAPPDATA%\Programs\Aura\Uninstall Aura.exe" /S
  set "FOUND_UNINST=1"
)
if "%FOUND_UNINST%"=="0" (
  echo      No installed copy found in standard folders ^(portable mode or already uninstalled^).
)

echo [3/4] Removing Startup entry and shortcuts...
reg delete "HKCU\Software\Microsoft\Windows\CurrentVersion\Run" /v "Aura" /f >nul 2>&1
reg delete "HKCU\Software\Microsoft\Windows\CurrentVersion\Run" /v "com.aura.musiccompanion" /f >nul 2>&1
del /F /Q "%USERPROFILE%\Desktop\Aura.lnk" >nul 2>&1
del /F /Q "%APPDATA%\Microsoft\Windows\Start Menu\Programs\Aura.lnk" >nul 2>&1

echo.
set /p WIPE_DATA="[4/4] Also delete saved settings, lyrics cache, and Wrapped stats? (Y/N): "
if /I "%WIPE_DATA%"=="Y" (
  rmdir /S /Q "%APPDATA%\aura" >nul 2>&1
  rmdir /S /Q "%LOCALAPPDATA%\aura-updater" >nul 2>&1
  echo      Removed user settings, cache, and stats.
) else (
  echo      Kept user settings in %APPDATA%\aura.
)

echo.
echo ========================================================
echo          Aura has been completely uninstalled!
echo ========================================================
echo.
pause
