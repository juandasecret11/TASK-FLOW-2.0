# Guía para exponer TASK FLOW

## Descripción

TASK FLOW es una aplicación local para organizar tareas. Permite registrar título, categoría, fecha límite y prioridad, y conservar los cambios en una base de datos MySQL.

## Preparar la demostración

1. Confirma que MySQL Server esté iniciado y que la tabla `taskflow_db.tasks_v2` exista.
2. Inicia TASK FLOW con `Iniciar_TASK_FLOW.bat` y abre <http://127.0.0.1:4173>.
3. Crea una tarea de demostración con categoría, fecha y prioridad alta.
4. Búscala y muestra Pendientes y Completadas.
5. Márcala como terminada, edítala y comprueba los cambios.
6. Recarga la página para mostrar que la tarea permanece guardada en MySQL.
7. Muestra Estadísticas y alterna el tema.

## Arquitectura

- **Interfaz:** HTML, CSS y JavaScript en el navegador.
- **Servidor y API:** Node.js recibe las solicitudes de la interfaz y valida los datos.
- **Base de datos:** MySQL guarda las tareas en `taskflow_db.tasks_v2`.
- **Conector:** `mysql2` comunica Node.js con MySQL mediante consultas parametrizadas.
- **Configuración local:** `.env` contiene los datos de conexión y está excluido de Git.

## Explicación de la persistencia

Al crear, actualizar o borrar una tarea, la interfaz llama a la API local. El servidor valida la solicitud y ejecuta una consulta parametrizada en MySQL. Cuando se recarga la página, la API consulta la tabla y devuelve las tareas guardadas. La tabla antigua `tasks` no se usa ni se modifica.

## Posibles preguntas

- **¿Qué tecnologías usa?** HTML, CSS y JavaScript para la interfaz, Node.js para el servidor y MySQL como base de datos.
- **¿Qué hace la API?** Recibe las operaciones de tareas, valida campos y comunica el navegador con MySQL.
- **¿Por qué se parametrizan consultas?** Los valores se envían separados del SQL, lo que evita concatenar texto del usuario en las instrucciones.
- **¿Dónde se guarda la contraseña?** En `.env` del equipo. Ese archivo no se comparte ni se sube al repositorio.
- **¿Necesita Internet al usarlo?** No para el uso local habitual. El primer inicio requiere Internet para descargar el conector, si todavía no está instalado.
- **¿Se puede usar desde otros equipos?** Esta versión escucha solo en el mismo computador. Para uso multiusuario habría que desplegarla en un servidor y controlar el acceso.

## Cierre

TASK FLOW ayuda a centralizar tareas y visualizar el avance en una interfaz sencilla. La versión actual está diseñada para uso local en un equipo con Node.js y MySQL Server.

