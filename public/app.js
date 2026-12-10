"use strict";

const API_URL = "/api/tasks";
const state = {
  tasks: [],
  view: "dashboard",
  search: "",
  filter: "Todas",
  loading: true,
  error: "",
  theme: localStorage.getItem("task-flow-theme") === "dark" ? "dark" : "light"
};

const viewDetails = {
  dashboard: { title: "Panel principal", subtitle: "Planifica lo importante y celebra cada avance." },
  tasks: { title: "Mis tareas", subtitle: "Consulta, busca y organiza todas tus actividades." },
  pending: { title: "Pendientes", subtitle: "Una lista clara de lo que todavía tienes por hacer." },
  completed: { title: "Completadas", subtitle: "Mira todo lo que ya lograste terminar." },
  stats: { title: "Estadísticas", subtitle: "Un resumen sencillo de tu actividad y progreso." }
};

const elements = {
  pageTitle: document.getElementById("page-title"),
  pageSubtitle: document.getElementById("page-subtitle"),
  todayLabel: document.getElementById("today-label"),
  summary: document.getElementById("summary-grid"),
  view: document.getElementById("view-content"),
  errorBanner: document.getElementById("error-banner"),
  errorText: document.getElementById("error-text"),
  taskDialog: document.getElementById("task-dialog"),
  taskForm: document.getElementById("task-form"),
  formError: document.getElementById("form-error"),
  toast: document.getElementById("toast")
};

function escapeHtml(value) {
  return String(value ?? "").replace(/[&<>"']/g, (character) => ({
    "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;"
  })[character]);
}

function todayISO() {
  const now = new Date();
  const year = now.getFullYear();
  const month = String(now.getMonth() + 1).padStart(2, "0");
  const day = String(now.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

function formatDate(value, options = {}) {
  if (!value) return "Sin fecha límite";
  const [year, month, day] = value.split("-").map(Number);
  const date = new Date(year, month - 1, day, 12);
  return new Intl.DateTimeFormat("es-CO", {
    day: "numeric", month: "short", ...options
  }).format(date);
}

function isOverdue(task) {
  return Boolean(task.dueDate && !task.done && task.dueDate < todayISO());
}

function sortByDate(first, second) {
  const firstDate = first.dueDate || "9999-12-31";
  const secondDate = second.dueDate || "9999-12-31";
  return firstDate.localeCompare(secondDate) || second.createdAt.localeCompare(first.createdAt);
}

async function request(url, options = {}) {
  let response;
  try {
    response = await fetch(url, {
      ...options,
      headers: { ...(options.body ? { "Content-Type": "application/json" } : {}), ...options.headers }
    });
  } catch {
    throw new Error("No se pudo comunicar con TASK FLOW. Revisa que la ventana de inicio siga abierta.");
  }

  if (response.status === 204) return null;
  const result = await response.json().catch(() => ({}));
  if (!response.ok) throw new Error(result.error || `La solicitud no se pudo completar (${response.status}).`);
  return result;
}

function tasksByCurrentView() {
  let items = [...state.tasks];
  if (state.view === "pending") items = items.filter((task) => !task.done);
  if (state.view === "completed") items = items.filter((task) => task.done);
  if (state.view === "tasks" && state.filter === "Pendientes") items = items.filter((task) => !task.done);
  if (state.view === "tasks" && state.filter === "Completadas") items = items.filter((task) => task.done);

  const query = state.search.trim().toLocaleLowerCase("es-CO");
  if (query) {
    items = items.filter((task) =>
      `${task.title} ${task.category}`.toLocaleLowerCase("es-CO").includes(query)
    );
  }

  return items.sort((first, second) => {
    if (first.done !== second.done) return first.done ? 1 : -1;
    return sortByDate(first, second);
  });
}

function renderSummary() {
  const total = state.tasks.length;
  const done = state.tasks.filter((task) => task.done).length;
  const pending = total - done;
  const overdue = state.tasks.filter(isOverdue).length;
  const cards = [
    { label: "Total de tareas", value: total, note: "En tu lista", icon: "list", tone: "purple" },
    { label: "Pendientes", value: pending, note: pending === 1 ? "Por completar" : "Por completar", icon: "clock", tone: "orange" },
    { label: "Completadas", value: done, note: "Buen trabajo, sigue así", icon: "check", tone: "green" },
    { label: "Atrasadas", value: overdue, note: overdue ? "Revisa sus fechas" : "Vas al día", icon: "calendar", tone: "red" }
  ];

  elements.summary.innerHTML = cards.map((card) => `
    <article class="summary-card tone-${card.tone}">
      <div class="summary-top"><span class="summary-label">${card.label}</span><span class="summary-icon"><svg class="icon"><use href="#i-${card.icon}"/></svg></span></div>
      <strong class="summary-number">${card.value}</strong>
      <div class="summary-note">${card.note}</div>
    </article>`).join("");

  document.getElementById("nav-total").textContent = total;
  document.getElementById("nav-pending").textContent = pending;
}

function renderTaskRow(task) {
  const overdue = isOverdue(task);
  const dateClass = overdue ? " overdue" : "";
  const dateText = overdue ? `Vencía ${formatDate(task.dueDate)}` : formatDate(task.dueDate);
  return `
    <article class="task-row ${task.done ? "done" : ""}" data-task-id="${escapeHtml(task.id)}">
      <button class="task-check" type="button" data-action="toggle" aria-label="${task.done ? "Marcar como pendiente" : "Marcar como completada"}: ${escapeHtml(task.title)}" aria-pressed="${task.done}">
        <svg class="icon"><use href="#i-check"/></svg>
      </button>
      <div class="task-main">
        <div class="task-title-line"><span class="task-title" title="${escapeHtml(task.title)}">${escapeHtml(task.title)}</span><span class="category-pill">${escapeHtml(task.category || "General")}</span></div>
        <div class="task-meta"><span class="meta-item${dateClass}"><svg class="icon"><use href="#i-calendar"/></svg>${escapeHtml(dateText)}</span><span class="meta-item">${task.done ? "Completada" : "En curso"}</span></div>
      </div>
      <div class="task-actions">
        <span class="priority-pill priority-${escapeHtml(task.priority)}">${escapeHtml(task.priority)}</span>
        <button class="icon-button" type="button" data-action="edit" aria-label="Editar: ${escapeHtml(task.title)}"><svg class="icon"><use href="#i-edit"/></svg></button>
        <button class="icon-button danger" type="button" data-action="delete" aria-label="Eliminar: ${escapeHtml(task.title)}"><svg class="icon"><use href="#i-trash"/></svg></button>
      </div>
    </article>`;
}

function renderEmptyState(title, description, canCreate = true) {
  return `<div class="empty-state">
    <span class="empty-illustration"><svg class="icon"><use href="#i-spark"/></svg></span>
    <h3>${escapeHtml(title)}</h3>
    <p>${escapeHtml(description)}</p>
    ${canCreate ? `<button class="text-button" type="button" data-action="create">Crear una tarea <svg class="icon"><use href="#i-arrow"/></svg></button>` : ""}
  </div>`;
}

function renderTaskList(tasks, emptyTitle, emptyDescription, canCreate = true) {
  if (state.loading) return `<div class="loading-state">Cargando tus tareas...</div>`;
  if (tasks.length === 0) return renderEmptyState(emptyTitle, emptyDescription, canCreate);
  return `<div class="task-list">${tasks.map(renderTaskRow).join("")}</div>`;
}

function renderDashboard() {
  const progress = state.tasks.length
    ? Math.round((state.tasks.filter((task) => task.done).length / state.tasks.length) * 100)
    : 0;
  const pending = state.tasks.filter((task) => !task.done).sort(sortByDate);
  const recent = pending.length ? pending.slice(0, 4) : [...state.tasks].sort((a, b) => b.updatedAt.localeCompare(a.updatedAt)).slice(0, 4);
  const listTitle = pending.length ? "Próximas tareas" : "Tus tareas recientes";
  const listSubtitle = pending.length ? "Mantén a la vista lo que sigue." : "Tus avances también merecen un espacio.";

  return `
    <section class="welcome-panel">
      <div class="welcome-copy">
        <span class="welcome-tag"><svg class="icon"><use href="#i-spark"/></svg> TU DÍA, A TU RITMO</span>
        <h2>${pending.length ? "¡Vas construyendo tu día, paso a paso!" : "Un espacio claro para empezar con calma."}</h2>
        <p>${pending.length ? `Tienes ${pending.length} ${pending.length === 1 ? "tarea pendiente" : "tareas pendientes"}. Elige una y empieza por ahí.` : "Agrega tus primeras tareas y convierte tus ideas en acciones pequeñas."}</p>
      </div>
      <div class="welcome-progress">
        <span class="progress-caption">Progreso completado</span>
        <strong class="progress-value">${progress}%</strong>
        <div class="progress-track" aria-label="${progress}% completado"><span style="width:${progress}%"></span></div>
        <span class="progress-foot">${state.tasks.filter((task) => task.done).length} de ${state.tasks.length} tareas completadas</span>
      </div>
    </section>
    <section class="panel">
      <div class="panel-heading">
        <div><h2>${listTitle}</h2><p>${listSubtitle}</p></div>
        <button class="text-button" type="button" data-action="go-tasks">Ver todas <svg class="icon"><use href="#i-arrow"/></svg></button>
      </div>
      ${renderTaskList(recent, "Aún no hay tareas", "Crea una tarea para comenzar a organizarte.")}
    </section>`;
}

function renderTaskView() {
  const displayed = tasksByCurrentView();
  const title = state.view === "pending" ? "Actividades por completar" : state.view === "completed" ? "Actividades completadas" : "Todas tus actividades";
  const description = state.view === "pending"
    ? "Marca una tarea cuando termines para actualizar tu avance."
    : state.view === "completed" ? "Cada tarea terminada suma a tu progreso." : "Busca, filtra y actualiza tus tareas desde aquí.";
  const filterControls = state.view === "tasks" ? `
    <div class="filter-group" role="group" aria-label="Filtrar tareas por estado">
      ${["Todas", "Pendientes", "Completadas"].map((filter) => `<button class="filter-button ${state.filter === filter ? "active" : ""}" type="button" data-filter="${filter}" aria-pressed="${state.filter === filter}">${filter}</button>`).join("")}
    </div>` : "";
  const emptyTitle = state.search ? "No encontramos coincidencias" : state.view === "pending" ? "No tienes tareas pendientes" : state.view === "completed" ? "Todavía no completas tareas" : "Tu lista está vacía";
  const emptyDescription = state.search ? "Prueba con otra palabra o categoría." : state.view === "pending" ? "Cuando agregues tareas aparecerán aquí." : state.view === "completed" ? "Las tareas que termines se mostrarán en esta sección." : "Agrega una actividad y organiza los detalles.";

  return `<section class="panel">
    <div class="panel-heading"><div><h2>${title}</h2><p>${description}</p></div><span class="summary-label">${displayed.length} ${displayed.length === 1 ? "resultado" : "resultados"}</span></div>
    <div class="task-toolbar">
      <label class="search-field"><svg class="icon"><use href="#i-search"/></svg><input id="task-search" type="search" value="${escapeHtml(state.search)}" placeholder="Buscar por tarea o categoría..." aria-label="Buscar tareas" autocomplete="off" /></label>
      ${filterControls}
    </div>
    ${renderTaskList(displayed, emptyTitle, emptyDescription)}
  </section>`;
}

function renderStats() {
  const total = state.tasks.length;
  const completed = state.tasks.filter((task) => task.done).length;
  const progress = total ? Math.round((completed / total) * 100) : 0;
  const categoryCounts = new Map();
  for (const task of state.tasks) {
    const category = task.category?.trim() || "General";
    categoryCounts.set(category, (categoryCounts.get(category) || 0) + 1);
  }
  const maxCategory = Math.max(1, ...categoryCounts.values());
  const categories = [...categoryCounts.entries()].sort((a, b) => b[1] - a[1]);
  const priorities = [
    { label: "Alta", count: state.tasks.filter((task) => task.priority === "Alta").length, color: "high" },
    { label: "Media", count: state.tasks.filter((task) => task.priority === "Media").length, color: "medium" },
    { label: "Baja", count: state.tasks.filter((task) => task.priority === "Baja").length, color: "low" }
  ];

  return `<div class="stats-layout">
    <section class="panel">
      <div class="panel-heading"><div><h2>Tu progreso</h2><p>Proporción de tareas completadas</p></div></div>
      <div class="completion-ring" style="--ring-value:${progress}%"><div class="completion-ring-inner"><strong>${progress}%</strong><span>completado</span></div></div>
      <p class="summary-label" style="text-align:center">${completed} completadas de ${total} tareas</p>
    </section>
    <section class="panel">
      <div class="panel-heading"><div><h2>Tareas por prioridad</h2><p>Distribución de tu lista actual</p></div></div>
      <div class="priority-summary">${priorities.map((item) => `<div class="priority-summary-row"><span><i class="priority-dot ${item.color}"></i>Prioridad ${item.label}</span><b>${item.count}</b></div>`).join("")}</div>
    </section>
    <section class="panel">
      <div class="panel-heading"><div><h2>Categorías</h2><p>Cómo se distribuyen tus tareas</p></div></div>
      ${categories.length ? `<div class="category-list">${categories.map(([name, count]) => `<div class="category-row"><span title="${escapeHtml(name)}">${escapeHtml(name)}</span><div class="category-bar"><span style="width:${Math.round(count / maxCategory * 100)}%"></span></div><b>${count}</b></div>`).join("")}</div>` : renderEmptyState("Sin categorías todavía", "Las categorías aparecen aquí al crear tareas.", false)}
    </section>
    <section class="panel">
      <div class="panel-heading"><div><h2>Resumen general</h2><p>El estado de tu organización</p></div></div>
      <div class="priority-summary">
        <div class="priority-summary-row"><span>Total de tareas</span><b>${total}</b></div>
        <div class="priority-summary-row"><span>Pendientes</span><b>${total - completed}</b></div>
        <div class="priority-summary-row"><span>Completadas</span><b>${completed}</b></div>
        <div class="priority-summary-row"><span>Atrasadas</span><b>${state.tasks.filter(isOverdue).length}</b></div>
      </div>
    </section>
  </div>`;
}

function render() {
  const details = viewDetails[state.view] || viewDetails.dashboard;
  elements.pageTitle.textContent = state.view === "dashboard" ? "Panel principal" : details.title;
  elements.pageSubtitle.textContent = details.subtitle;
  elements.todayLabel.textContent = new Intl.DateTimeFormat("es-CO", {
    weekday: "long", day: "numeric", month: "long", year: "numeric"
  }).format(new Date()).toLocaleUpperCase("es-CO");
  document.body.dataset.theme = state.theme;
  document.getElementById("theme-toggle").setAttribute("aria-pressed", String(state.theme === "dark"));
  document.getElementById("theme-label").textContent = state.theme === "dark" ? "Modo claro" : "Modo oscuro";
  document.querySelector("#theme-icon use").setAttribute("href", state.theme === "dark" ? "#i-sun" : "#i-moon");
  document.querySelectorAll(".nav-link[data-view]").forEach((button) => {
    const active = button.dataset.view === state.view;
    button.classList.toggle("active", active);
    if (active) button.setAttribute("aria-current", "page");
    else button.removeAttribute("aria-current");
  });

  renderSummary();
  if (state.loading) {
    elements.view.innerHTML = `<section class="panel loading-state">Cargando TASK FLOW...</section>`;
  } else if (state.view === "dashboard") {
    elements.view.innerHTML = renderDashboard();
  } else if (state.view === "stats") {
    elements.view.innerHTML = renderStats();
  } else {
    elements.view.innerHTML = renderTaskView();
  }

  elements.errorBanner.hidden = !state.error;
  elements.errorText.textContent = state.error;
}

async function loadTasks() {
  state.loading = true;
  render();
  try {
    const tasks = await request(API_URL);
    if (!Array.isArray(tasks)) throw new Error("La respuesta de tareas no tiene el formato esperado.");
    state.tasks = tasks;
    state.error = "";
  } catch (error) {
    state.error = error.message;
  } finally {
    state.loading = false;
    render();
  }
}

function openTaskDialog(task = null) {
  elements.taskForm.reset();
  elements.taskForm.dataset.taskId = task?.id || "";
  elements.taskForm.elements.title.value = task?.title || "";
  elements.taskForm.elements.category.value = task?.category || "";
  elements.taskForm.elements.dueDate.value = task?.dueDate || "";
  elements.taskForm.elements.priority.value = task?.priority || "Media";
  document.getElementById("dialog-title").textContent = task ? "Editar tarea" : "Crear una tarea";
  document.querySelector("#save-task-button span").textContent = task ? "Guardar cambios" : "Guardar tarea";
  elements.formError.hidden = true;
  elements.formError.textContent = "";
  elements.taskDialog.showModal();
  elements.taskForm.elements.title.focus();
}

function closeTaskDialog() {
  if (elements.taskDialog.open) elements.taskDialog.close();
}

let toastTimer;
function showToast(message) {
  elements.toast.textContent = message;
  elements.toast.classList.add("show");
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => elements.toast.classList.remove("show"), 2600);
}

async function saveTask(event) {
  event.preventDefault();
  const form = elements.taskForm;
  const taskId = form.dataset.taskId;
  const submit = document.getElementById("save-task-button");
  const payload = {
    title: form.elements.title.value.trim(),
    category: form.elements.category.value.trim() || "General",
    dueDate: form.elements.dueDate.value || null,
    priority: form.elements.priority.value
  };

  submit.disabled = true;
  elements.formError.hidden = true;
  try {
    await request(taskId ? `${API_URL}/${encodeURIComponent(taskId)}` : API_URL, {
      method: taskId ? "PATCH" : "POST",
      body: JSON.stringify(payload)
    });
    closeTaskDialog();
    showToast(taskId ? "Cambios guardados." : "Tarea creada y guardada.");
    await loadTasks();
  } catch (error) {
    elements.formError.textContent = error.message;
    elements.formError.hidden = false;
  } finally {
    submit.disabled = false;
  }
}

async function changeTask(taskId, action) {
  const task = state.tasks.find((item) => item.id === taskId);
  if (!task) return;

  if (action === "edit") {
    openTaskDialog(task);
    return;
  }

  if (action === "delete") {
    if (!window.confirm(`¿Quieres eliminar “${task.title}”?`)) return;
    try {
      await request(`${API_URL}/${encodeURIComponent(taskId)}`, { method: "DELETE" });
      showToast("Tarea eliminada.");
      await loadTasks();
    } catch (error) {
      state.error = error.message;
      render();
    }
    return;
  }

  if (action === "toggle") {
    try {
      await request(`${API_URL}/${encodeURIComponent(taskId)}`, {
        method: "PATCH",
        body: JSON.stringify({ done: !task.done })
      });
      showToast(task.done ? "Tarea marcada como pendiente." : "¡Tarea completada!");
      await loadTasks();
    } catch (error) {
      state.error = error.message;
      render();
    }
  }
}

document.getElementById("navigation").addEventListener("click", (event) => {
  const button = event.target.closest("[data-view]");
  if (!button) return;
  state.view = button.dataset.view;
  state.search = "";
  state.filter = "Todas";
  document.body.classList.remove("menu-open");
  render();
});

document.getElementById("add-task-button").addEventListener("click", () => openTaskDialog());
document.getElementById("close-dialog").addEventListener("click", closeTaskDialog);
document.getElementById("cancel-dialog").addEventListener("click", closeTaskDialog);
elements.taskForm.addEventListener("submit", saveTask);
document.getElementById("retry-button").addEventListener("click", loadTasks);
document.getElementById("theme-toggle").addEventListener("click", () => {
  state.theme = state.theme === "dark" ? "light" : "dark";
  localStorage.setItem("task-flow-theme", state.theme);
  render();
});
document.getElementById("mobile-menu").addEventListener("click", () => document.body.classList.add("menu-open"));
document.getElementById("mobile-backdrop").addEventListener("click", () => document.body.classList.remove("menu-open"));

elements.view.addEventListener("input", (event) => {
  if (event.target.id !== "task-search") return;
  state.search = event.target.value;
  const cursor = event.target.selectionStart;
  const view = state.view;
  const panel = elements.view.querySelector(".panel");
  if (panel) {
    const displayed = tasksByCurrentView();
    const list = panel.querySelector(".task-list, .empty-state, .loading-state");
    const emptyTitle = state.search ? "No encontramos coincidencias" : view === "pending" ? "No tienes tareas pendientes" : view === "completed" ? "Todavía no completas tareas" : "Tu lista está vacía";
    const emptyDescription = state.search ? "Prueba con otra palabra o categoría." : view === "pending" ? "Cuando agregues tareas aparecerán aquí." : view === "completed" ? "Las tareas que termines se mostrarán en esta sección." : "Agrega una actividad y organiza los detalles.";
    if (list) list.outerHTML = renderTaskList(displayed, emptyTitle, emptyDescription);
    const count = panel.querySelector(".panel-heading .summary-label");
    if (count) count.textContent = `${displayed.length} ${displayed.length === 1 ? "resultado" : "resultados"}`;
  }
  const input = document.getElementById("task-search");
  input?.focus();
  if (input && cursor !== null) input.setSelectionRange(cursor, cursor);
});

elements.view.addEventListener("click", (event) => {
  const filterButton = event.target.closest("[data-filter]");
  if (filterButton) {
    state.filter = filterButton.dataset.filter;
    render();
    document.getElementById("task-search")?.focus();
    return;
  }

  const actionButton = event.target.closest("[data-action]");
  if (!actionButton) return;
  const action = actionButton.dataset.action;
  if (action === "create") openTaskDialog();
  if (action === "go-tasks") {
    state.view = "tasks";
    state.search = "";
    render();
  }
  if (["edit", "delete", "toggle"].includes(action)) {
    const taskRow = actionButton.closest("[data-task-id]");
    if (taskRow) changeTask(taskRow.dataset.taskId, action);
  }
});

render();
loadTasks();
