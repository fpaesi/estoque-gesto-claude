@echo off
chcp 65001 > nul
cd /d "%~dp0"
echo === Teste do resumo diario (nao grava nada) ===
python resumo_diario.py --teste
pause
