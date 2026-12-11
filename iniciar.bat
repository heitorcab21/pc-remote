@echo off
chcp 65001 >nul
title PC Remote
cd /d "%~dp0"
where python >nul 2>nul || (echo Python nao encontrado. Instale em https://www.python.org/downloads/ & pause & exit /b)
python -c "import aiohttp, mss, PIL, psutil, qrcode, cryptography" 2>nul || (echo Instalando dependencias... & python -m pip install --user -r requirements.txt)
python server.py
pause
