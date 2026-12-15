@echo off
chcp 65001 > nul
cd /d "%~dp0"
echo === Resumo diario das temperaturas GESTO ===
python resumo_diario.py --dias 35
echo.
echo Se apareceu ERRO acima, copie a mensagem e envie. O historico fica em resumo.log.
pause
