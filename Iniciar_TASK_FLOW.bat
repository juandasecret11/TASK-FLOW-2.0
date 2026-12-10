@echo off
setlocal
cd /d "%~dp0"

where node.exe >nul 2>nul
if errorlevel 1 goto falta_node

if not exist ".env" goto configurar_env
if not exist "node_modules\mysql2\promise.js" goto instalar_mysql2
goto iniciar

:configurar_env
copy /y ".env.example" ".env" >nul
if errorlevel 1 goto error_env
echo.
echo Se creo el archivo .env para configurar la conexion a MySQL.
echo Escribe tu clave despues de DB_PASSWORD= y guarda el archivo.
notepad ".env"
echo.
echo Cuando guardes y cierres el Bloc de notas, vuelve a abrir este iniciador.
pause
exit /b 0

:instalar_mysql2
where npm.cmd >nul 2>nul
if errorlevel 1 goto falta_npm
echo.
echo Instalando el conector de MySQL (solo la primera vez)...
call npm install --no-audit --no-fund
if errorlevel 1 goto error_instalacion

:iniciar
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

:falta_npm
echo ERROR: No encuentro npm, que viene incluido con Node.js.
echo Reinstala Node.js 18 o superior y vuelve a iniciar TASK FLOW.
pause
exit /b 1

:error_env
echo ERROR: No se pudo crear .env. Revisa que exista .env.example.
pause
exit /b 1

:error_instalacion
echo.
echo No se pudo descargar mysql2. Revisa tu conexion a Internet y vuelve a iniciar.
pause
exit /b 1

:error_inicio
echo.
echo TASK FLOW se detuvo. Revisa el mensaje anterior.
pause
exit /b 1

