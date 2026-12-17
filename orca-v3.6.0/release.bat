@echo off
cd /d "%~dp0"
echo === Release a new Orca version ===
set BUMP=
set /p BUMP=Bump (patch / minor / major) [patch]: 
if "%BUMP%"=="" set BUMP=patch
git add .
git diff --cached --quiet || git commit -m "Update" || goto fail
git pull --rebase || goto fail
call npm version %BUMP% -m "Release %%%%s" || goto fail
git push --atomic --follow-tags || goto pushfail
echo.
echo Pushed. GitHub is building the installer: https://github.com/as1vn/Orca/actions
pause
exit /b 0
:pushfail
echo.
echo PUSH FAILED. Nothing was published. Fix the error above, then run:
echo     git push --atomic --follow-tags
echo Do not run release.bat again, it would bump the version twice.
pause
exit /b 1
:fail
echo.
echo STOPPED. Nothing was published. Read the error above.
pause
exit /b 1
