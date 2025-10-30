/* State */
const state = {
  subjects: [],
  selectedSubjectIds: new Set(),
  settings: { days: 5, periods: 6, startTime: "09:00", periodLength: 60, breakEnable: false, breakAfter: 3, breakLength: 20 },
  grid: [] // 2D array [row][col] → subjectId or null
};

/* Elements */
const els = {
  days: document.getElementById("days"),
  periods: document.getElementById("periods"),
  periodLength: document.getElementById("periodLength"),
  startTime: document.getElementById("startTime"),
  generateBtn: document.getElementById("generateBtn"),
  clearBtn: document.getElementById("clearBtn"),
  subjectList: document.getElementById("subjectList"),
  newSubject: document.getElementById("newSubject"),
  addSubjectBtn: document.getElementById("addSubjectBtn"),
  grid: document.getElementById("grid"),
  printBtn: document.getElementById("printBtn"),
  exportBtn: document.getElementById("exportBtn"),
  importInput: document.getElementById("importInput"),
  breakEnable: document.getElementById("breakEnable"),
  breakAfter: document.getElementById("breakAfter"),
  breakLength: document.getElementById("breakLength"),
  breakTimePreview: document.getElementById("breakTimePreview")
};

/* Utilities */
function uid() { return Math.random().toString(36).slice(2, 9); }
function clamp(n, min, max) { return Math.max(min, Math.min(max, n)); }

function parseTimeToMinutes(t) {
  const [h, m] = t.split(":").map(Number);
  return h * 60 + m;
}

function minutesToTime(mins) {
  const h = Math.floor(mins / 60) % 24;
  const m = mins % 60;
  return `${String(h).padStart(2, "0")}:${String(m).padStart(2, "0")}`;
}

function getDayLabels(days) {
  const labels = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];
  return labels.slice(0, days);
}

/* Persistence */
const STORAGE_KEY = "ttg:v1";
function save() {
  const data = {
    subjects: state.subjects,
    selectedSubjectIds: Array.from(state.selectedSubjectIds),
    settings: state.settings,
    grid: state.grid
  };
  localStorage.setItem(STORAGE_KEY, JSON.stringify(data));
}

function load() {
  const raw = localStorage.getItem(STORAGE_KEY);
  if (!raw) return false;
  try {
    const data = JSON.parse(raw);
    state.subjects = Array.isArray(data.subjects) ? data.subjects : [];
    state.selectedSubjectIds = new Set(data.selectedSubjectIds || []);
    state.settings = Object.assign(state.settings, data.settings || {});
    state.grid = Array.isArray(data.grid) ? data.grid : [];
    return true;
  } catch { return false; }
}

/* Subjects */
function addSubject(name) {
  const trimmed = name.trim();
  if (!trimmed) return;
  const subject = { id: uid(), name: trimmed };
  state.subjects.push(subject);
  state.selectedSubjectIds.add(subject.id);
  renderSubjects();
  save();
}

function removeSubject(id) {
  state.subjects = state.subjects.filter(s => s.id !== id);
  state.selectedSubjectIds.delete(id);
  // Remove from grid
  state.grid = state.grid.map(row => row.map(cell => (cell === id ? null : cell)));
  renderSubjects();
  renderGrid();
  save();
}

function toggleSubject(id, checked) {
  if (checked) state.selectedSubjectIds.add(id); else state.selectedSubjectIds.delete(id);
  save();
}

function renderSubjects() {
  els.subjectList.innerHTML = "";
  if (state.subjects.length === 0) {
    const empty = document.createElement("div");
    empty.className = "subject-item";
    empty.textContent = "No subjects yet. Add one above.";
    els.subjectList.appendChild(empty);
    return;
  }
  state.subjects.forEach((s, i) => {
    const item = document.createElement("div");
    item.className = "subject-item";

    const label = document.createElement("label");
    const checkbox = document.createElement("input");
    checkbox.type = "checkbox";
    checkbox.checked = state.selectedSubjectIds.has(s.id);
    checkbox.addEventListener("change", (e) => toggleSubject(s.id, e.target.checked));

    const name = document.createElement("span");
    name.textContent = s.name;

    const pill = document.createElement("span");
    pill.className = "pill";
    pill.textContent = `#${i + 1}`;

    label.appendChild(checkbox);
    label.appendChild(name);

    const del = document.createElement("button");
    del.className = "btn";
    del.textContent = "Remove";
    del.addEventListener("click", () => removeSubject(s.id));

    item.appendChild(label);
    item.appendChild(pill);
    item.appendChild(del);
    els.subjectList.appendChild(item);
  });
}

/* Grid rendering */
function renderGrid() {
  const days = Number(state.settings.days);
  const periods = Number(state.settings.periods);
  const periodLength = Number(state.settings.periodLength);
  const startMinutes = parseTimeToMinutes(state.settings.startTime);
  const breakEnabled = !!state.settings.breakEnable;
  const breakAfter = clamp(Number(state.settings.breakAfter), 1, Math.max(1, periods - 1));
  const breakLength = clamp(Number(state.settings.breakLength), 5, 180);

  // Ensure grid size
  if (state.grid.length !== periods || state.grid.some(r => r.length !== days)) {
    state.grid = Array.from({ length: periods }, () => Array.from({ length: days }, () => null));
  }

  const dayLabels = getDayLabels(days);

  const table = document.createElement("table");
  table.setAttribute("role", "table");

  const thead = document.createElement("thead");
  const hRow = document.createElement("tr");
  const corner = document.createElement("th");
  corner.textContent = "Period";
  hRow.appendChild(corner);
  dayLabels.forEach(d => {
    const th = document.createElement("th"); th.textContent = d; hRow.appendChild(th);
  });
  thead.appendChild(hRow);

  const tbody = document.createElement("tbody");
  let current = startMinutes;
  const totalRows = periods + (breakEnabled ? 1 : 0);
  let placedPeriods = 0;
  let insertedBreak = false;
  for (let r = 0; r < totalRows; r++) {
    const row = document.createElement("tr");
    const timeTh = document.createElement("th");
    if (breakEnabled && !insertedBreak && placedPeriods === breakAfter) {
      timeTh.className = "break";
      const end = current + breakLength;
      timeTh.innerHTML = `Break <span class="time-label">${minutesToTime(current)}–${minutesToTime(end)}</span>`;
      row.appendChild(timeTh);
      for (let c = 0; c < days; c++) {
        const td = document.createElement("td");
        td.className = "break";
        td.textContent = "Break";
        row.appendChild(td);
      }
      current += breakLength;
      insertedBreak = true;
    } else {
      const start = current;
      const end = start + periodLength;
      timeTh.innerHTML = `${placedPeriods + 1} <span class="time-label">${minutesToTime(start)}–${minutesToTime(end)}</span>`;
      row.appendChild(timeTh);
      for (let c = 0; c < days; c++) {
        const td = document.createElement("td");
        const subjectId = state.grid[placedPeriods][c];
        td.textContent = subjectId ? (state.subjects.find(s => s.id === subjectId)?.name || "?") : "";
        td.classList.toggle("empty", !subjectId);
        td.dataset.row = String(placedPeriods);
        td.dataset.col = String(c);
        td.addEventListener("click", onCellClick);
        td.addEventListener("contextmenu", onCellContextMenu);
        row.appendChild(td);
      }
      current += periodLength;
      placedPeriods++;
    }
    tbody.appendChild(row);
  }

  table.appendChild(thead);
  table.appendChild(tbody);
  els.grid.innerHTML = "";
  els.grid.appendChild(table);
}

function onCellClick(e) {
  const td = e.currentTarget;
  const r = Number(td.dataset.row);
  const c = Number(td.dataset.col);

  const selected = state.subjects.filter(s => state.selectedSubjectIds.has(s.id));
  if (selected.length === 0) return;

  const current = state.grid[r][c];
  const idx = current ? selected.findIndex(s => s.id === current) : -1;
  const next = selected[(idx + 1) % selected.length];
  state.grid[r][c] = next.id;
  renderGrid();
  save();
}

function onCellContextMenu(e) {
  e.preventDefault();
  const td = e.currentTarget;
  const r = Number(td.dataset.row);
  const c = Number(td.dataset.col);
  state.grid[r][c] = null;
  renderGrid();
  save();
}

/* Generation */
function generate() {
  const days = Number(state.settings.days);
  const periods = Number(state.settings.periods);
  if (days <= 0 || periods <= 0) return;

  const activeSubjects = state.subjects.filter(s => state.selectedSubjectIds.has(s.id));
  const subjectIds = activeSubjects.map(s => s.id);
  state.grid = Array.from({ length: periods }, () => Array.from({ length: days }, () => null));

  if (subjectIds.length === 0) { renderGrid(); save(); return; }

  // Simple round-robin distribution across the grid to balance subjects
  let ptr = 0;
  for (let r = 0; r < periods; r++) {
    for (let c = 0; c < days; c++) {
      state.grid[r][c] = subjectIds[ptr % subjectIds.length];
      ptr++;
    }
  }
  renderGrid();
  save();
}

/* Import / Export / Print */
function exportData() {
  const blob = new Blob([localStorage.getItem(STORAGE_KEY) || "{}"], { type: "application/json" });
  const url = URL.createObjectURL(blob);
  els.exportBtn.href = url;
  setTimeout(() => URL.revokeObjectURL(url), 2000);
}

function importData(file) {
  const reader = new FileReader();
  reader.onload = () => {
    try {
      const data = JSON.parse(reader.result);
      localStorage.setItem(STORAGE_KEY, JSON.stringify(data));
      load();
      syncControlsFromState();
      renderSubjects();
      renderGrid();
    } catch {}
  };
  reader.readAsText(file);
}

/* Control syncing */
function syncStateFromControls() {
  state.settings.days = Number(els.days.value);
  state.settings.periods = clamp(Number(els.periods.value), 1, 12);
  state.settings.periodLength = clamp(Number(els.periodLength.value), 15, 180);
  state.settings.startTime = els.startTime.value || "09:00";
  state.settings.breakEnable = !!els.breakEnable?.checked;
  state.settings.breakAfter = clamp(Number(els.breakAfter?.value || 1), 1, Math.max(1, state.settings.periods - 1));
  state.settings.breakLength = clamp(Number(els.breakLength?.value || 20), 5, 180);
}

function syncControlsFromState() {
  els.days.value = String(state.settings.days);
  els.periods.value = String(state.settings.periods);
  els.periodLength.value = String(state.settings.periodLength);
  els.startTime.value = state.settings.startTime;
  if (els.breakEnable) els.breakEnable.checked = !!state.settings.breakEnable;
  rebuildBreakAfterOptions();
  if (els.breakAfter) els.breakAfter.value = String(state.settings.breakAfter);
  if (els.breakLength) els.breakLength.value = String(state.settings.breakLength);
  updateBreakTimePreview();
}

function rebuildBreakAfterOptions() {
  if (!els.breakAfter) return;
  const periods = clamp(Number(els.periods.value || state.settings.periods), 1, 12);
  els.breakAfter.innerHTML = "";
  for (let i = 1; i <= Math.max(1, periods - 1); i++) {
    const opt = document.createElement("option");
    opt.value = String(i);
    opt.textContent = String(i);
    els.breakAfter.appendChild(opt);
  }
}

function updateBreakTimePreview() {
  if (!els.breakTimePreview) return;
  if (!state.settings.breakEnable) { els.breakTimePreview.textContent = ""; return; }
  const startMinutes = parseTimeToMinutes(state.settings.startTime);
  const beforeBreak = startMinutes + (state.settings.breakAfter * state.settings.periodLength);
  const end = beforeBreak + state.settings.breakLength;
  els.breakTimePreview.textContent = `Break: ${minutesToTime(beforeBreak)}–${minutesToTime(end)}`;
}

/* Init */
function init() {
  const hadSaved = load();
  if (!hadSaved) {
    // Seed with some common subjects
    ["Mathematics", "Physics", "Chemistry", "Biology", "History", "Geography", "English"].forEach(addSubject);
  }
  syncControlsFromState();
  renderSubjects();
  renderGrid();

  // Events
  els.addSubjectBtn.addEventListener("click", () => { addSubject(els.newSubject.value); els.newSubject.value = ""; els.newSubject.focus(); });
  els.newSubject.addEventListener("keydown", (e) => { if (e.key === "Enter") { addSubject(els.newSubject.value); els.newSubject.value = ""; } });

  [els.days, els.periods, els.periodLength, els.startTime].forEach(el => el.addEventListener("change", () => { rebuildBreakAfterOptions(); syncStateFromControls(); updateBreakTimePreview(); renderGrid(); save(); }));
  if (els.breakEnable) els.breakEnable.addEventListener("change", () => { syncStateFromControls(); updateBreakTimePreview(); renderGrid(); save(); });
  if (els.breakAfter) els.breakAfter.addEventListener("change", () => { syncStateFromControls(); updateBreakTimePreview(); renderGrid(); save(); });
  if (els.breakLength) els.breakLength.addEventListener("change", () => { syncStateFromControls(); updateBreakTimePreview(); renderGrid(); save(); });

  els.generateBtn.addEventListener("click", () => { syncStateFromControls(); generate(); });
  els.clearBtn.addEventListener("click", () => { state.grid = Array.from({ length: Number(state.settings.periods) }, () => Array.from({ length: Number(state.settings.days) }, () => null)); renderGrid(); save(); });

  els.printBtn.addEventListener("click", () => window.print());
  els.exportBtn.addEventListener("click", exportData);
  els.importInput.addEventListener("change", (e) => { const file = e.target.files?.[0]; if (file) importData(file); e.target.value = ""; });

  // Keyboard shortcuts
  document.addEventListener("keydown", (e) => {
    if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "p") { e.preventDefault(); window.print(); }
  });
}

document.addEventListener("DOMContentLoaded", init);


