@echo off
setlocal EnableExtensions DisableDelayedExpansion
chcp 65001 >nul
pushd "%~dp0" || exit /b 1

rem Always work in the directory containing this script, even inside another Git repository.
set "GIT_DIR=%CD%\.git"
set "GIT_WORK_TREE=%CD%"
set "GIT_INDEX_FILE="
set "REPO_URL=https://github.com/Hazzz895/FckCensorData.git"
set "PENDING=.git\fckcensor-setup.pending"

if exist "%PENDING%" goto configure
if exist ".git" goto existing
echo Создаём репозиторий FckCensorData в "%CD%"...
git init --initial-branch=main . || goto fail
type nul >"%PENDING%" || goto fail

:configure
git remote get-url origin >nul 2>&1
if errorlevel 1 (
    git remote add -t main origin "%REPO_URL%" || goto fail
)
git config --local --fixed-value --get remote.origin.url "%REPO_URL%" >nul || goto fail
git config remote.origin.promisor true || goto fail
git config remote.origin.partialclonefilter blob:none || goto fail
git rev-parse --verify HEAD >nul 2>&1 && goto files
echo Загружаем историю и структуру без аудиофайлов...
git fetch --no-tags --filter=blob:none origin main || goto fail
git read-tree refs/remotes/origin/main || goto fail
git update-ref refs/heads/main refs/remotes/origin/main || goto fail

:files
git branch --set-upstream-to=origin/main main || goto fail
rem Populate missing metadata only. Never replace local changes or secrets.
for %%F in (.gitignore list_v2.json list_v2.schema.json README.md append_track.py) do (
    if not exist "%%F" (
        git checkout HEAD -- "%%F" || goto fail
    )
)
set "GIT_NO_LAZY_FETCH=1"
git ls-files --deleted -z >".git\fckcensor-setup.paths" || goto fail
git update-index --skip-worktree -z --stdin <".git\fckcensor-setup.paths" || goto fail
del /q ".git\fckcensor-setup.paths" "%PENDING%"
goto ready

:existing
git rev-parse --verify HEAD >nul 2>&1 || goto fail
git ls-files --error-unmatch -- list_v2.json list_v2.schema.json README.md >nul || goto fail
echo Репозиторий уже настроен. Локальные файлы и индекс сохранены.

:ready
echo Корень репозитория данных:
git rev-parse --show-toplevel || goto fail
popd
exit /b 0

:fail
echo Ошибка настройки FckCensorData в "%CD%". Проверьте Git и доступ к репозиторию. 1>&2
popd
exit /b 1
