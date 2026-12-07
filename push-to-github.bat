@echo off
echo === Push Orca to github.com/as1vn/Orca ===
where git >nul 2>nul || (echo Git is not installed. Get it from https://git-scm.com/download/win then run this again. & pause & exit /b 1)
git config user.name >nul 2>nul || git config --global user.name "as1vn"
git config user.email >nul 2>nul || git config --global user.email "as1vn@users.noreply.github.com"
if not exist .git git init
git add .
git commit -m "Orca"
git branch -M main
git remote remove origin >nul 2>nul
git remote add origin https://github.com/as1vn/Orca.git
echo.
echo A browser window may pop up asking you to sign in to GitHub. Do that, then wait.
git push -u origin main
echo.
echo If it says "Repository not found", create the repo first at https://github.com/new (name: Orca, no README), then run this file again.
pause
