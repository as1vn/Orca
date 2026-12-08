@echo off
echo === Release a new Orca version ===
set /p BUMP=Bump (patch / minor / major) [patch]: 
if "%BUMP%"=="" set BUMP=patch
git add .
git commit -m "Update" >nul 2>nul
call npm version %BUMP% -m "Release v%%s"
if errorlevel 1 (echo npm version failed - see the message above. & pause & exit /b 1)
git push
git push --tags
echo.
echo Done. GitHub is building the installer now (about 5 minutes).
echo Watch it here: https://github.com/as1vn/Orca/actions
echo When it finishes, everyone's Orca updates itself.
pause
