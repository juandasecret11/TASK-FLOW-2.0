@echo off
setlocal
cd /d "%~dp0"

where node.exe >nul 2>nul
if errorlevel 1 goto falta_node

echo.
echo =====================================
echo       TASK FLOW - INICIANDO
echo =====================================
echo.
echo Cuando aparezca "TASK FLOW esta listo", abre:
echo http://127.0.0.1:4173
echo.
echo Manten esta ventana abierta mientras usas la aplicacion.
echo Para detenerla, presiona Ctrl+C.
echo.
node server.js
if errorlevel 1 goto error_inicio
exit /b 0

:falta_node
echo ERROR: No encuentro Node.js.
echo Instala Node.js 18 o superior y vuelve a abrir esta ventana.
pause
exit /b 1

:error_inicio
echo.
echo TASK FLOW se detuvo. Revisa el mensaje anterior.
pause
exit /b 1
