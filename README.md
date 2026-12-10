# TASK FLOW

Aplicación local para crear, organizar y hacer seguimiento de tareas. La interfaz funciona en el navegador, el servidor está hecho con Node.js y los datos se guardan en MySQL.

## Requisitos

- Windows 11.
- Node.js 18 o superior.
- MySQL Server 8 en ejecución. MySQL Workbench sirve para ejecutar el esquema, pero no es necesario dejar Workbench abierto mientras se usa la aplicación.
- Conexión a Internet en el primer inicio para instalar el conector `mysql2` si aún no está instalado.

## Preparación inicial

1. Abre MySQL Workbench y conéctate a tu servidor local.
2. Abre `database/schema.sql` y ejecútalo una vez. Crea `taskflow_db.tasks_v2`; la tabla anterior `tasks` queda intacta.
3. Haz doble clic en `Iniciar_TASK_FLOW.bat`. La primera vez crea `.env` a partir de `.env.example` y lo abre en el Bloc de notas.
4. En `.env`, escribe la contraseña de MySQL después de `DB_PASSWORD=`. Si tu usuario `root` no tiene contraseña, deja ese valor vacío. Guarda y cierra el Bloc de notas.
5. Vuelve a abrir `Iniciar_TASK_FLOW.bat`. Instalará `mysql2` automáticamente si hace falta y arrancará el servidor.
6. Entra a <http://127.0.0.1:4173>. Mantén abierta la ventana negra mientras usas la aplicación.

`Iniciar_TASK_FLOW.bat` necesita conexión a Internet solo para instalar `mysql2` la primera vez. La contraseña queda en `.env`, archivo excluido de Git.

## Funciones

- Crear, editar, completar, reabrir y eliminar tareas.
- Guardar título, categoría, fecha límite y prioridad.
- Buscar por nombre o categoría y filtrar por estado.
- Consultar panel, pendientes, completadas y estadísticas.
- Usar la interfaz en computador o celular.

## Estructura

- `public/`: interfaz HTML, CSS y JavaScript.
- `server.js`: servidor Node.js y API con consultas parametrizadas a MySQL.
- `database/schema.sql`: tabla `tasks_v2` para esta versión.
- `.env.example`: plantilla de conexión; la contraseña se configura en `.env` local.
- `Iniciar_TASK_FLOW.bat`: preparación e inicio en Windows.

## Solución de problemas

- **No se conecta:** confirma que el servicio MySQL esté iniciado y revisa `DB_HOST`, `DB_PORT`, `DB_USER` y `DB_PASSWORD` en `.env`.
- **No existe `tasks_v2`:** vuelve a ejecutar `database/schema.sql` desde Workbench.
- **No encuentra `mysql2`:** abre la carpeta con Internet y ejecuta nuevamente `Iniciar_TASK_FLOW.bat` para instalar la dependencia.
- **El puerto 4173 está ocupado:** cierra otra ventana de TASK FLOW y vuelve a iniciar.

Para detener la aplicación, presiona `Ctrl+C` en la ventana negra del servidor.

