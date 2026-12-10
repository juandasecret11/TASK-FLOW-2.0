# Guía breve para exponer TASK FLOW

## Descripción

TASK FLOW es una aplicación local para organizar tareas. Permite indicar un título, una categoría, una fecha límite y una prioridad. Cada cambio se conserva en un archivo JSON del proyecto.

## Qué mostrar

1. Abre `Iniciar_TASK_FLOW.bat` y entra a `http://127.0.0.1:4173`.
2. En el panel principal explica las tarjetas: total, pendientes, completadas y atrasadas.
3. Crea una tarea de ejemplo con categoría, fecha y prioridad alta.
4. Búscala por el título y luego muestra las secciones Pendientes y Completadas.
5. Márcala como terminada; comprueba que cambie de sección y que avance el porcentaje.
6. Edita otra tarea, elimina una de prueba y recarga la página para mostrar que los datos permanecen.
7. Muestra Estadísticas y alterna al tema oscuro.

## Cómo está organizado

- **Interfaz:** HTML, CSS y JavaScript; corre en el navegador.
- **Servidor y API:** Node.js sin paquetes externos. Recibe las acciones de la interfaz y administra las tareas.
- **Persistencia:** archivo `data/tasks.json`, leído y actualizado por el servidor local.
- **Seguridad básica:** el servidor escucha únicamente en `127.0.0.1`; valida los datos recibidos y guarda los cambios mediante un archivo temporal para evitar escrituras incompletas.

## Cierre

TASK FLOW resuelve el registro y seguimiento cotidiano de tareas en una interfaz responsive. La información se conserva en el equipo, sin depender de una cuenta, Internet o un servidor de base de datos externo.
