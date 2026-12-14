@echo off
setlocal
cd /d "%~dp0"
set "URL=http://127.0.0.1:8060/"
curl.exe -fsS --max-time 2 "%URL%gp.php" 2>nul | findstr /C:"rows" >nul
if not errorlevel 1 goto open
set "PHP="
for %%P in (php.exe) do set "PHP=%%~$PATH:P"
if not defined PHP for /d %%D in ("%~dp0..\..\bin\php\php-8*") do if exist "%%~fD\php.exe" set "PHP=%%~fD\php.exe"
if not defined PHP (
  echo Khong tim thay PHP 8. Hay mo Laragon va kiem tra PHP.
  pause
  exit /b 1
)
echo Triplet Island - %URL%
echo Giu cua so nay khi choi. Nhan Ctrl+C de dung server.
start "" "%URL%"
"%PHP%" -S 127.0.0.1:8060
if errorlevel 1 pause
exit /b
:open
start "" "%URL%"
