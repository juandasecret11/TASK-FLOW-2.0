"use strict";

const http = require("node:http");
const path = require("node:path");
const fs = require("node:fs/promises");

const ROOT = __dirname;
const PUBLIC_DIR = path.join(ROOT, "public");
const ENV_FILE = path.join(ROOT, ".env");
const HOST = "127.0.0.1";
const PORT = Number(process.env.PORT || 4173);
const MAX_BODY_BYTES = 1024 * 1024;
const VALID_PRIORITIES = new Set(["Baja", "Media", "Alta"]);
const TASK_COLUMNS = "id, title, category, due_date, priority, done, created_at, updated_at";
let pool;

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
  const databaseFailure = error && (error.code === "ECONNREFUSED" || error.code === "ER_ACCESS_DENIED_ERROR"
    || error.code === "ER_BAD_DB_ERROR" || error.code === "ER_NO_SUCH_TABLE"
    || error.code === "PROTOCOL_CONNECTION_LOST" || error.code === "ETIMEDOUT");
  const status = error instanceof ApiError ? error.status : databaseFailure ? 503 : 500;
  if (status === 500) console.error("Error de TASK FLOW:", error?.message || error);
  if (databaseFailure) console.error(`Error de MySQL (${error.code}). Revisa .env, MySQL y database/schema.sql.`);
  sendJson(response, status, {
    error: error instanceof ApiError ? error.message : databaseFailure
      ? "No se pudo acceder a MySQL. Revisa que el servidor esté iniciado, los datos de .env y que hayas ejecutado database/schema.sql."
      : "Ocurrió un error local al procesar la solicitud."
  });
}

function loadEnvironmentFile() {
  let contents;
  try {
    contents = require("node:fs").readFileSync(ENV_FILE, "utf8");
  } catch (error) {
    if (error.code === "ENOENT") throw new Error("Falta el archivo .env. Copia .env.example como .env y configura tu conexión a MySQL.");
    throw error;
  }

  for (const line of contents.split(/\r?\n/)) {
    const trimmed = line.trim();
    if (!trimmed || trimmed.startsWith("#")) continue;
    const separator = trimmed.indexOf("=");
    if (separator < 1) continue;
    const key = trimmed.slice(0, separator).trim();
    let value = trimmed.slice(separator + 1).trim();
    if ((value.startsWith('"') && value.endsWith('"')) || (value.startsWith("'") && value.endsWith("'"))) {
      value = value.slice(1, -1);
    }
    if (!Object.hasOwn(process.env, key)) process.env[key] = value;
  }
}

function mapTask(row) {
  const sqlDateTime = (value) => String(value).replace(" ", "T");
  return {
    id: String(row.id),
    title: row.title,
    category: row.category,
    dueDate: row.due_date || null,
    priority: row.priority,
    done: Boolean(row.done),
    createdAt: sqlDateTime(row.created_at),
    updatedAt: sqlDateTime(row.updated_at)
  };
}

async function initializeStorage() {
  loadEnvironmentFile();
  let mysql;
  try {
    mysql = require("mysql2/promise");
  } catch (error) {
    if (error.code === "MODULE_NOT_FOUND") {
      throw new Error("Falta instalar mysql2. Ejecuta npm install en la carpeta TASK FLOW.");
    }
    throw error;
  }

  pool = mysql.createPool({
    host: process.env.DB_HOST || "127.0.0.1",
    port: Number(process.env.DB_PORT || 3306),
    database: process.env.DB_NAME || "taskflow_db",
    user: process.env.DB_USER || "root",
    password: process.env.DB_PASSWORD || "",
    waitForConnections: true,
    connectionLimit: 5,
    connectTimeout: 5000,
    dateStrings: true,
    supportBigNumbers: true,
    bigNumberStrings: true,
    charset: "utf8mb4"
  });
  await pool.query("SELECT 1");
  await pool.query("SELECT id FROM tasks_v2 LIMIT 0");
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
    title,
    category,
    dueDate,
    priority,
    done
  };
}

async function handleApi(request, response, pathname) {
  if (request.method === "GET" && pathname === "/api/health") {
    await pool.query("SELECT 1");
    sendJson(response, 200, { status: "ok", storage: "MySQL conectado" });
    return;
  }

  if (request.method === "GET" && pathname === "/api/tasks") {
    const [rows] = await pool.query(`SELECT ${TASK_COLUMNS} FROM tasks_v2 ORDER BY created_at DESC, id DESC`);
    sendJson(response, 200, rows.map(mapTask));
    return;
  }

  if (request.method === "POST" && pathname === "/api/tasks") {
    const body = await readRequestJson(request);
    const task = normalizeTask(body);
    const [result] = await pool.execute(
      "INSERT INTO tasks_v2 (title, category, due_date, priority, done) VALUES (?, ?, ?, ?, ?)",
      [task.title, task.category, task.dueDate, task.priority, task.done]
    );
    const [rows] = await pool.execute(`SELECT ${TASK_COLUMNS} FROM tasks_v2 WHERE id = ?`, [result.insertId]);
    const created = mapTask(rows[0]);
    sendJson(response, 201, created);
    return;
  }

  const taskMatch = pathname.match(/^\/api\/tasks\/([^/]+)$/);
  if (taskMatch) {
    const taskId = decodeURIComponent(taskMatch[1]);
    if (!/^\d+$/.test(taskId)) throw new ApiError(404, "No encontramos esa tarea.");

    if (request.method === "PATCH") {
      const body = await readRequestJson(request);
      const [currentRows] = await pool.execute(`SELECT ${TASK_COLUMNS} FROM tasks_v2 WHERE id = ?`, [taskId]);
      if (!currentRows.length) throw new ApiError(404, "No encontramos esa tarea.");
      const current = mapTask(currentRows[0]);
      const task = normalizeTask(body, current);
      await pool.execute(
        "UPDATE tasks_v2 SET title = ?, category = ?, due_date = ?, priority = ?, done = ? WHERE id = ?",
        [task.title, task.category, task.dueDate, task.priority, task.done, taskId]
      );
      const [updatedRows] = await pool.execute(`SELECT ${TASK_COLUMNS} FROM tasks_v2 WHERE id = ?`, [taskId]);
      const updated = mapTask(updatedRows[0]);
      sendJson(response, 200, updated);
      return;
    }

    if (request.method === "DELETE") {
      const [result] = await pool.execute("DELETE FROM tasks_v2 WHERE id = ?", [taskId]);
      if (!result.affectedRows) throw new ApiError(404, "No encontramos esa tarea.");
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
    console.log(`Base de datos: ${process.env.DB_NAME || "taskflow_db"} (tabla tasks_v2).`);
    console.log("Para detenerlo, presiona Ctrl+C en esta ventana.");
  }))
  .catch((error) => {
    console.error("No se pudo conectar TASK FLOW con MySQL:", error.message);
    if (error.code === "ECONNREFUSED" || error.code === "ER_ACCESS_DENIED_ERROR"
      || error.code === "ER_BAD_DB_ERROR" || error.code === "ER_NO_SUCH_TABLE"
      || error.code === "PROTOCOL_CONNECTION_LOST" || error.code === "ETIMEDOUT") {
      console.error("Comprueba que MySQL esté iniciado, revisa los valores de .env y ejecuta database/schema.sql en MySQL Workbench.");
    }
    process.exitCode = 1;
  });

