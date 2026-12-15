@echo off
chcp 65001 > nul
cd /d "%~dp0"
echo === Agendando o resumo diario das temperaturas (de hora em hora) ===
set PY=pythonw
where pythonw > nul 2> nul
if errorlevel 1 set PY=python
schtasks /Create /TN "GESTO Resumo Temperaturas" /TR "%PY% \"%~dp0resumo_diario.py\"" /SC HOURLY /ST 00:10 /F
if errorlevel 1 goto erro
echo.
echo Agendado. O resumo roda sozinho de hora em hora (so trabalha uma vez por dia).
pause
exit /b 0
:erro
echo.
echo Nao consegui agendar. Copie a mensagem acima e envie.
pause
exit /b 1
