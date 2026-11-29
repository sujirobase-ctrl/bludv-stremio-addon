@echo off
setlocal
cd /d "%~dp0"
set "BLUDV_BASE_URL=https://bludv2.com"
set "PORT=7000"
if not exist "node_modules\stremio-addon-sdk" (
    echo Instalando dependencias...
    call npm ci --ignore-scripts --no-audit --no-fund
    if errorlevel 1 (
        pause
        exit /b 1
    )
)
echo BLUDV para Stremio
echo Instale no Stremio: http://localhost:7000/manifest.json
echo Mantenha esta janela aberta durante o uso.
node index.js
pause
