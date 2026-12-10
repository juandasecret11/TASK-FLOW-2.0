"use strict";

const http = require("node:http");
const path = require("node:path");
const fs = require("node:fs/promises");
const { randomUUID } = require("node:crypto");

const ROOT = __dirname;
const PUBLIC_DIR = path.join(ROOT, "public");
const DATA_DIR = path.join(ROOT, "data");
const DATA_FILE = path.join(DATA_DIR, "tasks.json");
const HOST = "127.0.0.1";
const PORT = Number(process.env.PORT || 4173);
const MAX_BODY_BYTES = 1024 * 1024;
const VALID_PRIORITIES = new Set(["Baja", "Media", "Alta"]);

class ApiError extends Error {
  constructor(status, message) {
    super(message);
    this.status = status;
  }
}

function sendJson(response, status, value) {
  response.writeHead(status, {
    "Content-Type": "application/json; charset=utf-8",
    "Cache-Control": "no-store",
    "X-Content-Type-Options": "nosniff"
  });
  response.end(JSON.stringify(value));
}

function sendError(response, error) {
  const status = error instanceof ApiError ? error.status : 500;
  if (status === 500) console.error("Error de TASK FLOW:", error);
  sendJson(response, status, {
    error: error instanceof ApiError ? error.message : "Ocurrió un error local al procesar la solicitud."
  });
}

async function readTasks() {
  const content = await fs.readFile(DATA_FILE, "utf8");
  const tasks = JSON.parse(content);
  if (!Array.isArray(tasks)) throw new Error("El archivo local de tareas no contiene una lista válida.");
  return tasks;
}

async function saveTasks(tasks) {
  const temporaryFile = path.join(DATA_DIR, `tasks-${process.pid}-${randomUUID()}.tmp`);
  try {
    await fs.writeFile(temporaryFile, `${JSON.stringify(tasks, null, 2)}\n`, "utf8");
    await fs.rename(temporaryFile, DATA_FILE);
  } catch (error) {
    await fs.rm(temporaryFile, { force: true }).catch(() => {});
    throw error;
  }
}

async function initializeStorage() {
  await fs.mkdir(DATA_DIR, { recursive: true });
  try {
    await readTasks();
  } catch (error) {
    if (error.code === "ENOENT") {
      await fs.writeFile(DATA_FILE, "[]\n", "utf8");
      return;
    }
    throw error;
  }
}

async function readRequestJson(request) {
  if (!(request.headers["content-type"] || "").toLowerCase().includes("application/json")) {
    throw new ApiError(415, "La solicitud debe enviarse como JSON.");
  }

  const chunks = [];
  let size = 0;
  for await (const chunk of request) {
    size += chunk.length;
    if (size > MAX_BODY_BYTES) throw new ApiError(413, "La solicitud supera el tamaño permitido.");
    chunks.push(chunk);
  }

  try {
    return JSON.parse(Buffer.concat(chunks).toString("utf8"));
  } catch {
    throw new ApiError(400, "El contenido recibido no es JSON válido.");
  }
}

function normalizeTask(body, existing = null) {
  if (!body || typeof body !== "object" || Array.isArray(body)) {
    throw new ApiError(400, "Los datos de la tarea no son válidos.");
  }

  const title = String(body.title ?? existing?.title ?? "").trim();
  if (!title) throw new ApiError(400, "Escribe el nombre de la tarea.");
  if (title.length > 120) throw new ApiError(400, "El nombre admite máximo 120 caracteres.");

  const category = String(body.category ?? existing?.category ?? "General").trim() || "General";
  if (category.length > 50) throw new ApiError(400, "La categoría admite máximo 50 caracteres.");

  const dateValue = body.dueDate === undefined ? (existing?.dueDate ?? null) : body.dueDate;
  const dueDate = dateValue === "" || dateValue === null ? null : String(dateValue);
  if (dueDate !== null) {
    if (!/^\d{4}-\d{2}-\d{2}$/.test(dueDate)) {
      throw new ApiError(400, "La fecha debe tener el formato año-mes-día.");
    }
    const parsedDate = new Date(`${dueDate}T00:00:00.000Z`);
    if (Number.isNaN(parsedDate.valueOf()) || parsedDate.toISOString().slice(0, 10) !== dueDate) {
      throw new ApiError(400, "La fecha seleccionada no existe.");
    }
  }

  const priority = String(body.priority ?? existing?.priority ?? "Media");
  if (!VALID_PRIORITIES.has(priority)) throw new ApiError(400, "Selecciona una prioridad válida.");

  const done = body.done === undefined ? Boolean(existing?.done) : body.done;
  if (typeof done !== "boolean") throw new ApiError(400, "El estado de la tarea no es válido.");

  return {
    id: existing?.id || randomUUID(),
    title,
    category,
    dueDate,
    priority,
    done,
    createdAt: existing?.createdAt || new Date().toISOString(),
    updatedAt: new Date().toISOString()
  };
}

let mutationQueue = Promise.resolve();
function serializeMutation(operation) {
  const result = mutationQueue.then(operation);
  mutationQueue = result.catch(() => {});
  return result;
}

async function handleApi(request, response, pathname) {
  if (request.method === "GET" && pathname === "/api/health") {
    sendJson(response, 200, { status: "ok", storage: "archivo local" });
    return;
  }

  if (request.method === "GET" && pathname === "/api/tasks") {
    sendJson(response, 200, await readTasks());
    return;
  }

  if (request.method === "POST" && pathname === "/api/tasks") {
    const body = await readRequestJson(request);
    const task = normalizeTask(body);
    const created = await serializeMutation(async () => {
      const tasks = await readTasks();
      tasks.push(task);
      await saveTasks(tasks);
      return task;
    });
    sendJson(response, 201, created);
    return;
  }

  const taskMatch = pathname.match(/^\/api\/tasks\/([^/]+)$/);
  if (taskMatch) {
    const taskId = decodeURIComponent(taskMatch[1]);

    if (request.method === "PATCH") {
      const body = await readRequestJson(request);
      const updated = await serializeMutation(async () => {
        const tasks = await readTasks();
        const index = tasks.findIndex((task) => task.id === taskId);
        if (index < 0) throw new ApiError(404, "No encontramos esa tarea.");
        const task = normalizeTask(body, tasks[index]);
        tasks[index] = task;
        await saveTasks(tasks);
        return task;
      });
      sendJson(response, 200, updated);
      return;
    }

    if (request.method === "DELETE") {
      const deleted = await serializeMutation(async () => {
        const tasks = await readTasks();
        const index = tasks.findIndex((task) => task.id === taskId);
        if (index < 0) throw new ApiError(404, "No encontramos esa tarea.");
        tasks.splice(index, 1);
        await saveTasks(tasks);
      });
      sendJson(response, 200, { deleted: true });
      return;
    }
  }

  if (pathname.startsWith("/api/")) throw new ApiError(404, "No encontramos esa dirección de la API.");
  throw new ApiError(405, "Método no permitido.");
}

const CONTENT_TYPES = {
  ".html": "text/html; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".js": "text/javascript; charset=utf-8",
  ".json": "application/json; charset=utf-8",
  ".svg": "image/svg+xml",
  ".ico": "image/x-icon"
};

async function handleStatic(request, response, pathname) {
  if (request.method !== "GET" && request.method !== "HEAD") {
    throw new ApiError(405, "Método no permitido.");
  }

  let relativePath;
  try {
    relativePath = decodeURIComponent(pathname === "/" ? "/index.html" : pathname);
  } catch {
    throw new ApiError(400, "La dirección solicitada no es válida.");
  }

  const filePath = path.resolve(PUBLIC_DIR, `.${relativePath}`);
  if (filePath !== PUBLIC_DIR && !filePath.startsWith(`${PUBLIC_DIR}${path.sep}`)) {
    throw new ApiError(403, "No se permite acceder a esa ruta.");
  }

  let content;
  try {
    content = await fs.readFile(filePath);
  } catch (error) {
    if (error.code === "ENOENT" || error.code === "EISDIR") throw new ApiError(404, "No encontramos ese archivo.");
    throw error;
  }

  response.writeHead(200, {
    "Content-Type": CONTENT_TYPES[path.extname(filePath).toLowerCase()] || "application/octet-stream",
    "Content-Length": content.length,
    "Cache-Control": "no-store",
    "X-Content-Type-Options": "nosniff"
  });
  response.end(request.method === "HEAD" ? undefined : content);
}

const server = http.createServer(async (request, response) => {
  try {
    const requestUrl = new URL(request.url, `http://${HOST}:${PORT}`);
    if (requestUrl.pathname.startsWith("/api/")) {
      await handleApi(request, response, requestUrl.pathname);
    } else {
      await handleStatic(request, response, requestUrl.pathname);
    }
  } catch (error) {
    if (!response.headersSent) sendError(response, error);
    else response.destroy();
  }
});

server.on("error", (error) => {
  if (error.code === "EADDRINUSE") {
    console.error(`El puerto ${PORT} ya está ocupado. Cierra la otra ventana de TASK FLOW e inténtalo de nuevo.`);
  } else {
    console.error("No se pudo iniciar TASK FLOW:", error.message);
  }
  process.exitCode = 1;
});

initializeStorage()
  .then(() => server.listen(PORT, HOST, () => {
    console.log("TASK FLOW está listo.");
    console.log(`Abre en tu navegador: http://${HOST}:${PORT}`);
    console.log("Los cambios se guardan en data/tasks.json.");
    console.log("Para detenerlo, presiona Ctrl+C en esta ventana.");
  }))
  .catch((error) => {
    console.error("No se pudo preparar el archivo local de tareas:", error.message);
    process.exitCode = 1;
  });
