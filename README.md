# TASK FLOW

Sistema local para planificar actividades, hacer seguimiento de pendientes y consultar el progreso.

## Empezar en Windows 11

1. Instala Node.js 18 o superior si el equipo aún no lo tiene.
2. Abre la carpeta `TASK FLOW`.
3. Haz doble clic en `Iniciar_TASK_FLOW.bat`.
4. Cuando la ventana diga que TASK FLOW está listo, abre <http://127.0.0.1:4173>.
5. Mantén abierta la ventana del iniciador mientras usas la aplicación.

No necesita Java, Maven, MySQL ni `npm install`. La aplicación usa solo Node.js y los módulos que ya vienen con él.

## Qué permite hacer

- Crear tareas con categoría, fecha límite y prioridad.
- Editar, completar, reabrir y eliminar tareas.
- Buscar por nombre o categoría y filtrar por estado.
- Ver panel principal, pendientes, completadas y estadísticas.
- Consultar totales, progreso, categorías, prioridades y tareas atrasadas.
- Alternar tema claro y oscuro.
- Usar la interfaz desde computador o celular.

Las tareas se guardan localmente en `data/tasks.json`; siguen ahí al cerrar el navegador o reiniciar la aplicación. El servidor escucha solo en este equipo (`127.0.0.1`), por lo que no publica la lista en Internet.

## Archivos principales

- `server.js`: servidor local, API y almacenamiento de tareas.
- `public/index.html`: estructura y formulario.
- `public/styles.css`: diseño adaptable y temas.
- `public/app.js`: navegación y acciones de la interfaz.
- `data/tasks.json`: archivo que se crea al iniciar y conserva las tareas.

## Si no abre

- Si aparece que no se encuentra Node.js, instala la versión LTS desde <https://nodejs.org/> y vuelve a iniciar.
- Si el puerto 4173 ya está ocupado, cierra la otra ventana de TASK FLOW y vuelve a intentarlo.
- Si Windows muestra una pregunta de firewall, la aplicación solo necesita ejecutarse localmente; cancela el permiso de acceso a redes públicas.

## Preparado para GitHub

El proyecto incluye `.gitignore` para no subir `data/tasks.json` con tareas personales. Aún no tiene repositorio ni se ha subido a GitHub.
