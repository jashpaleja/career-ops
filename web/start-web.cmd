@echo off
rem Double-click to build and start the career-ops web app, then open it in the browser.
rem Close this window (or press Ctrl+C) to stop the app.
title career-ops web
cd /d "%~dp0" || goto :failed
set "PORT=3000"
set "URL=http://127.0.0.1:3000"

rem Port 3000 in use: stop what holds it, since building over a live server would break it.
rem When that is this app, start from its own window, so the old window closes too.
powershell -NoProfile -Command "$held = { Get-NetTCPConnection -LocalPort 3000 -State Listen -ErrorAction SilentlyContinue }; $ids = @(& $held | Select-Object -ExpandProperty OwningProcess -Unique); if (-not $ids) { exit 0 }; Write-Host 'Port 3000 is in use. Closing it first.'; foreach ($id in $ids) { $p = Get-CimInstance Win32_Process -Filter ('ProcessId=' + $id); while ($p) { $id = $p.ProcessId; $p = Get-CimInstance Win32_Process -Filter ('ProcessId=' + $p.ParentProcessId) | Where-Object { $_.CommandLine -match 'start-web\.cmd|npm-cli\.js|server\.mjs' } }; taskkill /PID $id /T /F | Out-Null }; foreach ($i in 1..20) { if (-not (& $held)) { exit 0 }; Start-Sleep -Milliseconds 500 }; Write-Host 'Port 3000 could not be closed. Close the program that uses it, then run this again.'; exit 1"
if errorlevel 1 goto :failed

call npm run build
if errorlevel 1 goto :failed

rem Runs beside the server: opens the browser once the port answers, gives up after 60 seconds.
start "" /b powershell -NoProfile -Command "foreach ($i in 1..60) { try { (New-Object Net.Sockets.TcpClient).Connect('127.0.0.1', 3000); Start-Process '%URL%'; break } catch { Start-Sleep 1 } }"

call npm start
if errorlevel 1 goto :failed
exit /b 0

:failed
echo.
echo Something went wrong. The error is above.
pause
exit /b 1
