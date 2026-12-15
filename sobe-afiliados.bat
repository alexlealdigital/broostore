@echo off
setlocal
title Sobe - afiliados BrooStore
cd /d "%~dp0"
for /f "delims=" %%b in ('git symbolic-ref --short HEAD') do set "BRANCH=%%b"
if not defined BRANCH set "BRANCH=main"
echo Pasta : %cd%
echo Branch: %BRANCH%
echo.
git add -A -- . ":(exclude)sobe-afiliados.bat"
if errorlevel 1 goto erro
git commit -m "feat(afiliados): link ?ref=, comissao por gatilho no banco, area /afiliados e afiliado no cartao"
if errorlevel 1 goto erro
git pull --rebase origin %BRANCH%
if errorlevel 1 goto erro
git push -u origin %BRANCH%
if errorlevel 1 goto erro
echo.
echo ===== SOBE OK: enviado para %BRANCH% =====
goto fim
:erro
echo.
echo ===== SOBE FALHOU: veja a mensagem acima =====
:fim
pause
(goto) 2>nul & del "%~f0"
