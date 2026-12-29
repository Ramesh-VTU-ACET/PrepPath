const STORAGE_KEY = "preppath-state-v1";

const initialState = {
  role: "Software Engineer",
  tasks: [
    { id: "p-1", title: "Revise arrays, strings & hashing", track: "DSA", duration: 45, day: "today", done: false },
    { id: "p-2", title: "Solve two-pointer practice problems", track: "DSA", duration: 45, day: "today", done: false },
    { id: "p-3", title: "Review process scheduling basics", track: "Core CS", duration: 30, day: "today", done: true },
    { id: "p-4", title: "Practice percentages & ratios", track: "Aptitude", duration: 30, day: "today", done: false },
    { id: "p-5", title: "Prepare your project introduction", track: "Interview", duration: 25, day: "today", done: false },
    { id: "p-6", title: "Learn binary tree traversals", track: "DSA", duration: 45, day: "tomorrow", done: false },
    { id: "p-7", title: "Revise SQL joins and indexes", track: "Core CS", duration: 40, day: "week", done: false },
    { id: "p-8", title: "Complete a timed aptitude set", track: "Aptitude", duration: 30, day: "week", done: true },
  ],
};

const trackInfo = {
  DSA: { label: "Data structures & algorithms", icon: "⌘", color: "#8d73dc", className: "dsa" },
  "Core CS": { label: "Core computer science", icon: "◫", color: "#6da4d7", className: "core-cs" },
  Aptitude: { label: "Aptitude & reasoning", icon: "◷", color: "#e5aa54", className: "aptitude" },
  Interview: { label: "Interview readiness", icon: "✧", color: "#58b388", className: "interview" },
};

const weekDays = ["M", "T", "W", "T", "F", "S", "S"];
let state = loadState();
let activeTaskFilter = "Today";
let activeTrack = null;
let toastTimeout;

const taskList = document.querySelector("#task-list");
const taskEmpty = document.querySelector("#task-empty");
const taskModal = document.querySelector("#task-modal");
const taskForm = document.querySelector("#task-form");

function loadState() {
  try {
    const saved = localStorage.getItem(STORAGE_KEY);
    if (!saved) return structuredClone(initialState);
    const parsed = JSON.parse(saved);
    if (!parsed || !Array.isArray(parsed.tasks)) throw new Error("Saved plan is not valid.");
    return {
      role: typeof parsed.role === "string" ? parsed.role : initialState.role,
      tasks: parsed.tasks.filter((task) =>
        task && typeof task.id === "string" && typeof task.title === "string" &&
        trackInfo[task.track] && Number.isFinite(Number(task.duration)) &&
        ["today", "tomorrow", "week"].includes(task.day) && typeof task.done === "boolean"
      ),
    };
  } catch (error) {
    console.error("Could not load PrepPath plan:", error);
    return structuredClone(initialState);
  }
}

function saveState() {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
  } catch (error) {
    console.error("Could not save PrepPath plan:", error);
    showToast("Your change could not be saved in this browser.");
  }
}

function escapeHtml(value) {
  return String(value).replace(/[&<>"']/g, (character) => ({
    "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;",
  })[character]);
}

function getTaskLabel(task) {
  if (task.day === "today") return "Today";
  if (task.day === "tomorrow") return "Tomorrow";
  return "Later this week";
}

function visibleTasks() {
  let tasks = state.tasks;
  if (activeTrack) tasks = tasks.filter((task) => task.track === activeTrack);
  if (activeTaskFilter === "Completed") return tasks.filter((task) => task.done);
  if (activeTaskFilter === "Upcoming") return tasks.filter((task) => !task.done && task.day !== "today");
  if (activeTaskFilter === "Today") return tasks.filter((task) => task.day === "today");
  return tasks;
}

function renderTasks() {
  const tasks = visibleTasks();
  taskList.innerHTML = tasks.map((task) => {
    const info = trackInfo[task.track];
    return `
      <div class="task-row${task.done ? " completed" : ""}">
        <input class="task-check" type="checkbox" data-task-id="${escapeHtml(task.id)}" aria-label="Mark ${escapeHtml(task.title)} complete"${task.done ? " checked" : ""} />
        <div class="task-copy">
          <div class="task-title" title="${escapeHtml(task.title)}">${escapeHtml(task.title)}</div>
          <div class="task-subtitle"><span class="task-track" style="--track-color:${info.color}">${escapeHtml(task.track)}</span><span>·</span><span class="task-duration">${Number(task.duration)} min</span><span>·</span><span class="task-date">${getTaskLabel(task)}</span></div>
        </div>
        <button class="task-menu" type="button" data-delete-task="${escapeHtml(task.id)}" aria-label="Remove ${escapeHtml(task.title)}">×</button>
      </div>`;
  }).join("");

  taskEmpty.hidden = tasks.length > 0;
  taskList.hidden = tasks.length === 0;
  document.querySelector("#today-count").textContent = tasks.length;
  document.querySelector("#today-tab-count").textContent = state.tasks.filter((task) => task.day === "today").length;
  document.querySelector("#nav-task-count").textContent = state.tasks.filter((task) => !task.done).length;
}

function renderRoadmap() {
  document.querySelector("#roadmap-list").innerHTML = Object.entries(trackInfo).map(([track, info]) => {
    const related = state.tasks.filter((task) => task.track === track);
    const done = related.filter((task) => task.done).length;
    const percent = related.length ? Math.round((done / related.length) * 100) : 0;
    return `
      <button class="roadmap-item" type="button" data-roadmap-track="${escapeHtml(track)}" aria-label="${escapeHtml(info.label)}, ${percent}% complete. Show ${escapeHtml(track)} tasks.">
        <span class="roadmap-icon ${info.className}">${info.icon}</span>
        <span class="roadmap-copy"><strong>${escapeHtml(info.label)}</strong><span class="roadmap-bar"><span style="width:${percent}%;--track-color:${info.color}"></span></span></span>
        <span class="roadmap-percent">${percent}%</span>
      </button>`;
  }).join("");
}

function renderStats() {
  const completed = state.tasks.filter((task) => task.done);
  const plannedMinutes = state.tasks.reduce((total, task) => total + Number(task.duration), 0);
  const progress = state.tasks.length ? Math.round((completed.length / state.tasks.length) * 100) : 0;
  document.querySelector("#metric-sessions").textContent = state.tasks.length;
  document.querySelector("#metric-hours").textContent = (plannedMinutes / 60).toFixed(plannedMinutes % 60 === 0 ? 0 : 1);
  document.querySelector("#metric-done").textContent = completed.length;
  document.querySelector("#overall-progress-label").textContent = `${progress}%`;
  document.querySelector("#overall-progress-bar").style.width = `${progress}%`;
  document.querySelector("#completed-summary").textContent = `${completed.length} of ${state.tasks.length} study sessions completed`;
  document.querySelector("#remaining-summary").textContent = state.tasks.length - completed.length ? `${state.tasks.length - completed.length} more to go` : "You did it!";
}

function renderWeek() {
  const today = new Date();
  const mondayOffset = (today.getDay() + 6) % 7;
  const activeToday = state.tasks.some((task) => task.day === "today" && task.done);
  document.querySelector("#streak-days").innerHTML = weekDays.map((day, index) => {
    const isToday = index === mondayOffset;
    const isPast = index < mondayOffset;
    const isActive = isToday ? activeToday : isPast && index === Math.max(0, mondayOffset - 1) && state.tasks.some((task) => task.done);
    return `<span class="streak-day">${day}<i class="${isActive ? "active" : ""}"${isToday ? ' aria-label="Today"' : ""}>${isActive ? "✓" : isToday ? "•" : ""}</i></span>`;
  }).join("");
}

function render() {
  renderStats();
  renderTasks();
  renderRoadmap();
  renderWeek();
  document.querySelector("#role-label").textContent = state.role;
}

function selectFilter(filter) {
  activeTaskFilter = filter;
  document.querySelectorAll(".task-filter").forEach((button) => button.classList.toggle("active", button.dataset.taskFilter === filter));
  const title = activeTrack
    ? `${activeTrack} sessions `
    : document.querySelector("#breadcrumb").textContent === "Study planner"
      ? `${filter === "All" ? "All study" : filter} sessions `
      : "Your study plan ";
  document.querySelector("#planner-title").childNodes[0].textContent = title;
  renderTasks();
}

function setPage(page, track) {
  activeTrack = track || null;
  const isRoadmap = page === "roadmap";
  const isTasks = page === "tasks";
  document.querySelector("#breadcrumb").textContent = track ? `${track} tasks` : isRoadmap ? "Skill roadmap" : isTasks ? "Study planner" : "Dashboard";
  document.querySelector("#page-title").innerHTML = track
    ? `${escapeHtml(trackInfo[track].label)} <span class="sparkle" aria-hidden="true">✳</span>`
    : isRoadmap ? "Your roadmap, at your pace <span class=\"sparkle\" aria-hidden=\"true\">✳</span>"
      : isTasks ? "Make time for your goals <span class=\"sparkle\" aria-hidden=\"true\">✳</span>"
        : "You’ve got this, Alex <span class=\"sparkle\" aria-hidden=\"true\">✳</span>";
  document.querySelector("#page-description").textContent = track
    ? `A little practice in ${track.toLowerCase()} goes a long way.`
    : isRoadmap ? "Build a balanced foundation for the roles you want."
      : isTasks ? "Plan manageable study sessions and keep your momentum."
        : "Small, steady steps are how big things happen. Here’s your plan for today.";
  document.querySelectorAll(".nav-link").forEach((button) => button.classList.toggle("active", button.dataset.page === page));
  document.querySelectorAll(".track-link").forEach((button) => button.classList.toggle("track-active", button.dataset.track === track));
  document.querySelector("#planner-title").childNodes[0].textContent = track ? `${track} sessions ` : isTasks ? "All study sessions " : "Your study plan ";
  document.querySelector("#see-all-tasks").hidden = isTasks || Boolean(track);
  if (isTasks || track) selectFilter("All");
  else if (activeTaskFilter === "All") selectFilter("Today");
  if (isRoadmap) document.querySelector("#open-roadmap").setAttribute("aria-label", "You are viewing skill roadmap");
  renderTasks();
}

function showToast(message) {
  const toast = document.querySelector("#toast");
  toast.textContent = message;
  toast.classList.add("visible");
  window.clearTimeout(toastTimeout);
  toastTimeout = window.setTimeout(() => toast.classList.remove("visible"), 2800);
}

function openModal() {
  taskModal.hidden = false;
  document.body.style.overflow = "hidden";
  taskModal.querySelector('input[name="title"]').focus();
}

function closeModal() {
  taskModal.hidden = true;
  document.body.style.overflow = "";
  taskForm.reset();
}

function setTargetRole() {
  const requested = window.prompt("What role are you preparing for?", state.role);
  if (requested === null) return;
  const role = requested.trim();
  if (!role) {
    showToast("Please enter a role name.");
    return;
  }
  state.role = role.slice(0, 40);
  saveState();
  render();
  showToast(`Your target role is now ${state.role}.`);
}

document.querySelectorAll("[data-open-task]").forEach((button) => button.addEventListener("click", openModal));
document.querySelector(".modal-close").addEventListener("click", closeModal);
document.querySelector(".cancel-modal").addEventListener("click", closeModal);
taskModal.addEventListener("click", (event) => {
  if (event.target === taskModal) closeModal();
});
document.addEventListener("keydown", (event) => {
  if (event.key === "Escape" && !taskModal.hidden) closeModal();
});

document.querySelectorAll(".task-filter").forEach((button) => {
  button.addEventListener("click", () => selectFilter(button.dataset.taskFilter));
});
document.querySelectorAll(".nav-link").forEach((button) => {
  button.addEventListener("click", () => setPage(button.dataset.page));
});
document.querySelectorAll(".track-link").forEach((button) => {
  button.addEventListener("click", () => setPage("tasks", button.dataset.track));
});
document.querySelector("#see-all-tasks").addEventListener("click", () => setPage("tasks"));
document.querySelector("#open-roadmap").addEventListener("click", () => setPage("roadmap"));
document.querySelector("#edit-target").addEventListener("click", setTargetRole);

document.querySelector("#roadmap-list").addEventListener("click", (event) => {
  const item = event.target.closest("[data-roadmap-track]");
  if (item) setPage("tasks", item.dataset.roadmapTrack);
});

taskList.addEventListener("change", (event) => {
  const checkbox = event.target.closest(".task-check");
  if (!checkbox) return;
  const task = state.tasks.find((item) => item.id === checkbox.dataset.taskId);
  if (!task) return;
  task.done = checkbox.checked;
  saveState();
  render();
  showToast(task.done ? "Nice work! One more step checked off." : "Session moved back to your plan.");
});

taskList.addEventListener("click", (event) => {
  const removeButton = event.target.closest("[data-delete-task]");
  if (!removeButton) return;
  const removed = state.tasks.find((task) => task.id === removeButton.dataset.deleteTask);
  state.tasks = state.tasks.filter((task) => task.id !== removeButton.dataset.deleteTask);
  saveState();
  render();
  if (removed) showToast("Study session removed from your plan.");
});

taskForm.addEventListener("submit", (event) => {
  event.preventDefault();
  if (!taskForm.reportValidity()) return;
  const formData = new FormData(taskForm);
  const task = {
    id: `p-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
    title: String(formData.get("title")).trim(),
    track: String(formData.get("track")),
    duration: Number(formData.get("duration")),
    day: String(formData.get("day")),
    done: false,
  };
  state.tasks.push(task);
  saveState();
  closeModal();
  setPage("tasks");
  selectFilter(task.day === "today" ? "Today" : "Upcoming");
  showToast("Your study session is on the plan. You’ve got this!");
});

document.querySelector("#today-date").textContent = new Intl.DateTimeFormat(undefined, {
  weekday: "short", month: "short", day: "numeric",
}).format(new Date());
render();
