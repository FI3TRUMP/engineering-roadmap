/* Engineering Self-Learning Roadmap - app logic
 * State (checkbox progress, notes, streak, theme, collapsed sections) is
 * persisted in localStorage. Nothing leaves your browser. Export/Import lets
 * you back it up or move it to another device.
 *
 * Progress is weighted by hours: a 24h course counts far more than a 1h video.
 * Resources may contain individual `lectures`; each lecture is tracked
 * separately and contributes its own hours to progress.
 */

(function () {
  "use strict";

  const STORAGE_KEY = "eng-roadmap-v1";
  const SCHEMA_VERSION = 2;

  /* ---------- State ---------- */
  const defaultState = () => ({
    version: SCHEMA_VERSION,
    done: {}, // leafId -> true (leaf = lecture id, or resource id if no lectures)
    notes: {}, // moduleId -> string
    collapsed: {}, // phaseId -> true (phase collapsed)
    lectureOpen: {}, // resourceId -> true (lecture list expanded)
    theme: "dark",
    lastStudied: null, // YYYY-MM-DD
    streak: 0,
  });

  let state = loadState();

  function loadState() {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (!raw) return defaultState();
      const parsed = JSON.parse(raw);
      return Object.assign(defaultState(), parsed);
    } catch (e) {
      console.warn("Could not load saved progress, starting fresh.", e);
      return defaultState();
    }
  }

  function saveState() {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
    } catch (e) {
      toast("Could not save - storage may be full or blocked.");
      console.error(e);
    }
  }

  /* ---------- Date / streak helpers ---------- */
  function todayStr() {
    const d = new Date();
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(
      d.getDate()
    ).padStart(2, "0")}`;
  }

  function daysBetween(aStr, bStr) {
    const a = new Date(aStr + "T00:00:00");
    const b = new Date(bStr + "T00:00:00");
    return Math.round((b - a) / 86400000);
  }

  function registerStudyActivity() {
    const today = todayStr();
    if (state.lastStudied === today) return;
    if (state.lastStudied) {
      const gap = daysBetween(state.lastStudied, today);
      state.streak = gap === 1 ? state.streak + 1 : 1;
    } else {
      state.streak = 1;
    }
    state.lastStudied = today;
  }

  /* ---------- Leaf model ----------
   * A "leaf" is the smallest trackable unit:
   *   - each lecture of a resource that has lectures, OR
   *   - the resource itself when it has no lectures.
   * Progress is the sum of leaf hours that are done over total leaf hours.
   */
  function resourceLeaves(r) {
    if (r.lectures && r.lectures.length) {
      return r.lectures.map((l) => ({
        id: l.id,
        hours: l.hours || 0,
      }));
    }
    return [{ id: r.id, hours: r.hours || 0 }];
  }

  function resourceHours(r) {
    return resourceLeaves(r).reduce((s, l) => s + l.hours, 0);
  }

  function resourceProgress(r) {
    const leaves = resourceLeaves(r);
    const total = leaves.length;
    const done = leaves.filter((l) => state.done[l.id]).length;
    const hours = leaves.reduce((s, l) => s + l.hours, 0);
    const hoursDone = leaves
      .filter((l) => state.done[l.id])
      .reduce((s, l) => s + l.hours, 0);
    return { total, done, hours, hoursDone, complete: total > 0 && done === total };
  }

  function phaseStats(phase) {
    let hours = 0;
    let hoursDone = 0;
    let items = 0;
    let itemsDone = 0;
    phase.modules.forEach((m) =>
      m.resources.forEach((r) => {
        resourceLeaves(r).forEach((l) => {
          items++;
          hours += l.hours;
          if (state.done[l.id]) {
            itemsDone++;
            hoursDone += l.hours;
          }
        });
      })
    );
    return {
      items,
      itemsDone,
      hours,
      hoursDone,
      pct: hours ? Math.round((hoursDone / hours) * 100) : 0,
    };
  }

  function overallStats() {
    let hours = 0;
    let hoursDone = 0;
    let items = 0;
    let itemsDone = 0;
    CURRICULUM.phases.forEach((p) => {
      const s = phaseStats(p);
      hours += s.hours;
      hoursDone += s.hoursDone;
      items += s.items;
      itemsDone += s.itemsDone;
    });
    return {
      items,
      itemsDone,
      hours,
      hoursDone,
      pct: hours ? Math.round((hoursDone / hours) * 100) : 0,
    };
  }

  function fmtHours(h) {
    const r = Math.round(h * 10) / 10;
    return (Number.isInteger(r) ? r : r.toFixed(1)) + "h";
  }

  /* ---------- Rendering ---------- */
  const $ = (sel) => document.querySelector(sel);

  function renderHeader() {
    $("#app-title").textContent = CURRICULUM.title;
    $("#app-subtitle").textContent = CURRICULUM.subtitle;
    document.title = CURRICULUM.title;
  }

  function renderRoadmap() {
    const root = $("#roadmap");
    root.innerHTML = "";

    CURRICULUM.phases.forEach((phase) => {
      const stats = phaseStats(phase);
      const collapsed = !!state.collapsed[phase.id];

      const phaseEl = document.createElement("section");
      phaseEl.className = "phase" + (collapsed ? " collapsed" : "");

      const head = document.createElement("div");
      head.className = "phase-head";
      head.setAttribute("role", "button");
      head.setAttribute("tabindex", "0");
      head.innerHTML = `
        <span class="chevron" aria-hidden="true">▾</span>
        <div class="phase-head-text">
          <h2 class="phase-title"></h2>
          <p class="phase-goal"></p>
          <div class="phase-meta">
            <span class="phase-pace"></span>
            <div class="phase-mini-bar"><div class="phase-mini-fill"></div></div>
            <span class="phase-mini-pct"></span>
          </div>
        </div>`;
      head.querySelector(".phase-title").textContent = phase.title;
      head.querySelector(".phase-goal").textContent = phase.goal;
      head.querySelector(".phase-pace").textContent = phase.pace;
      head.querySelector(".phase-mini-fill").style.width = stats.pct + "%";
      head.querySelector(".phase-mini-pct").textContent =
        `${stats.pct}% · ${fmtHours(stats.hoursDone)}/${fmtHours(stats.hours)}`;

      const toggle = () => {
        state.collapsed[phase.id] = !state.collapsed[phase.id];
        phaseEl.classList.toggle("collapsed");
        saveState();
      };
      head.addEventListener("click", toggle);
      head.addEventListener("keydown", (e) => {
        if (e.key === "Enter" || e.key === " ") {
          e.preventDefault();
          toggle();
        }
      });

      const body = document.createElement("div");
      body.className = "phase-body";
      phase.modules.forEach((mod) => body.appendChild(renderModule(mod)));

      phaseEl.appendChild(head);
      phaseEl.appendChild(body);
      root.appendChild(phaseEl);
    });
  }

  function renderModule(mod) {
    const modEl = document.createElement("div");
    modEl.className = "module";

    const title = document.createElement("h3");
    title.className = "module-title";
    title.textContent = mod.title;
    modEl.appendChild(title);

    if (mod.lens) {
      const lens = document.createElement("p");
      lens.className = "module-lens";
      lens.textContent = mod.lens;
      modEl.appendChild(lens);
    }

    mod.resources.forEach((r) => modEl.appendChild(renderResource(r)));

    modEl.appendChild(renderNotes(mod));
    return modEl;
  }

  function makeTag(text, extra) {
    const span = document.createElement("span");
    span.className = "tag" + (extra ? " " + extra : "");
    span.textContent = text;
    return span;
  }

  function titleNode(text, url, forId) {
    const lbl = document.createElement("label");
    if (forId) lbl.setAttribute("for", forId);
    if (url) {
      const a = document.createElement("a");
      a.href = url;
      a.target = "_blank";
      a.rel = "noopener noreferrer";
      a.textContent = text;
      a.addEventListener("click", (e) => e.stopPropagation());
      lbl.appendChild(a);
    } else {
      lbl.textContent = text;
    }
    return lbl;
  }

  function renderResource(r) {
    const hasLectures = !!(r.lectures && r.lectures.length);
    if (!hasLectures) return renderSimpleResource(r);
    return renderResourceGroup(r);
  }

  function renderSimpleResource(r) {
    const row = document.createElement("div");
    row.className = "resource" + (state.done[r.id] ? " done" : "");

    const cb = document.createElement("input");
    cb.type = "checkbox";
    cb.checked = !!state.done[r.id];
    cb.id = "cb-" + r.id;
    cb.addEventListener("change", () => {
      if (cb.checked) {
        state.done[r.id] = true;
        registerStudyActivity();
      } else {
        delete state.done[r.id];
      }
      row.classList.toggle("done", cb.checked);
      saveState();
      refreshStats();
    });

    const main = document.createElement("div");
    main.className = "resource-main";

    const titleEl = document.createElement("div");
    titleEl.className = "resource-title";
    titleEl.appendChild(titleNode(r.title, r.url, cb.id));

    const meta = document.createElement("div");
    meta.className = "resource-meta";
    if (r.type) meta.appendChild(makeTag(r.type, "type"));
    if (r.source) meta.appendChild(makeTag(r.source));
    if (r.hours) meta.appendChild(makeTag("~" + fmtHours(r.hours)));

    main.appendChild(titleEl);
    main.appendChild(meta);

    row.appendChild(cb);
    row.appendChild(main);
    return row;
  }

  function renderResourceGroup(r) {
    const group = document.createElement("div");
    group.className = "resource-group";
    const open = !!state.lectureOpen[r.id];
    if (open) group.classList.add("open");

    const prog = resourceProgress(r);

    /* header row */
    const header = document.createElement("div");
    header.className = "resource resource-head" + (prog.complete ? " done" : "");

    const chevron = document.createElement("span");
    chevron.className = "lec-chevron";
    chevron.textContent = "▾";
    chevron.setAttribute("aria-hidden", "true");

    const cb = document.createElement("input");
    cb.type = "checkbox";
    cb.id = "cb-" + r.id;
    cb.checked = prog.complete;
    cb.indeterminate = prog.done > 0 && !prog.complete;
    cb.title = "Mark all lectures done";
    cb.addEventListener("change", () => {
      const markAll = cb.checked;
      r.lectures.forEach((l) => {
        if (markAll) state.done[l.id] = true;
        else delete state.done[l.id];
      });
      if (markAll) registerStudyActivity();
      saveState();
      renderRoadmap();
      refreshStats();
    });

    const main = document.createElement("div");
    main.className = "resource-main";

    const titleEl = document.createElement("div");
    titleEl.className = "resource-title";
    titleEl.appendChild(titleNode(r.title, r.url, cb.id));

    const meta = document.createElement("div");
    meta.className = "resource-meta";
    if (r.type) meta.appendChild(makeTag(r.type, "type"));
    if (r.source) meta.appendChild(makeTag(r.source));
    meta.appendChild(makeTag(r.lectures.length + " lectures"));
    const progTag = makeTag(
      `${prog.done}/${prog.total} · ${fmtHours(prog.hoursDone)}/${fmtHours(prog.hours)}`,
      "progress-tag"
    );
    meta.appendChild(progTag);

    main.appendChild(titleEl);
    main.appendChild(meta);

    header.appendChild(chevron);
    header.appendChild(cb);
    header.appendChild(main);

    /* clicking the header (not the checkbox/link) toggles the lecture list */
    header.addEventListener("click", (e) => {
      if (e.target === cb || e.target.tagName === "A") return;
      state.lectureOpen[r.id] = !state.lectureOpen[r.id];
      group.classList.toggle("open");
      saveState();
    });

    /* lecture list */
    const list = document.createElement("div");
    list.className = "lecture-list";
    r.lectures.forEach((l, i) => list.appendChild(renderLecture(r, l, i)));

    group.appendChild(header);
    group.appendChild(list);
    return group;
  }

  function renderLecture(r, l, i) {
    const row = document.createElement("div");
    row.className = "lecture" + (state.done[l.id] ? " done" : "");

    const cb = document.createElement("input");
    cb.type = "checkbox";
    cb.id = "cb-" + l.id;
    cb.checked = !!state.done[l.id];
    cb.addEventListener("change", () => {
      if (cb.checked) {
        state.done[l.id] = true;
        registerStudyActivity();
      } else {
        delete state.done[l.id];
      }
      saveState();
      renderRoadmap();
      refreshStats();
    });

    const num = document.createElement("span");
    num.className = "lecture-num";
    num.textContent = (i + 1).toString().padStart(2, "0");

    const titleEl = document.createElement("div");
    titleEl.className = "lecture-title";
    titleEl.appendChild(titleNode(l.title, l.url || r.url, cb.id));

    const hrs = document.createElement("span");
    hrs.className = "lecture-hours";
    hrs.textContent = l.hours ? fmtHours(l.hours) : "";

    row.appendChild(cb);
    row.appendChild(num);
    row.appendChild(titleEl);
    row.appendChild(hrs);
    return row;
  }

  function renderNotes(mod) {
    const wrap = document.createElement("div");
    wrap.className = "notes-wrap";

    const hasNote = !!(state.notes[mod.id] && state.notes[mod.id].trim());
    const btn = document.createElement("button");
    btn.className = "notes-toggle";
    btn.textContent = hasNote ? "✎ Notes" : "+ Add notes";

    const area = document.createElement("textarea");
    area.className = "notes-area" + (hasNote ? "" : " hidden");
    area.placeholder = "Your takeaways, questions, opportunity ideas...";
    area.value = state.notes[mod.id] || "";

    let saveTimer = null;
    area.addEventListener("input", () => {
      clearTimeout(saveTimer);
      saveTimer = setTimeout(() => {
        const val = area.value.trim();
        if (val) state.notes[mod.id] = area.value;
        else delete state.notes[mod.id];
        saveState();
        btn.textContent = val ? "✎ Notes" : "+ Add notes";
      }, 400);
    });

    btn.addEventListener("click", () => {
      area.classList.toggle("hidden");
      if (!area.classList.contains("hidden")) area.focus();
    });

    wrap.appendChild(btn);
    wrap.appendChild(area);
    return wrap;
  }

  /* ---------- Stats refresh (no full re-render) ---------- */
  function refreshStats() {
    const o = overallStats();
    $("#stat-done").textContent = o.itemsDone;
    $("#stat-total").textContent = o.items;
    $("#stat-hours").textContent = fmtHours(o.hoursDone);
    $("#stat-hours-total").textContent = fmtHours(o.hours);
    $("#stat-streak").textContent = state.streak || 0;
    $("#stat-last").textContent = state.lastStudied || "—";
    $("#overall-fill").style.width = o.pct + "%";
    $("#overall-pct").textContent = o.pct + "%";

    const phaseEls = document.querySelectorAll(".phase");
    CURRICULUM.phases.forEach((phase, i) => {
      const s = phaseStats(phase);
      const el = phaseEls[i];
      if (!el) return;
      el.querySelector(".phase-mini-fill").style.width = s.pct + "%";
      el.querySelector(".phase-mini-pct").textContent =
        `${s.pct}% · ${fmtHours(s.hoursDone)}/${fmtHours(s.hours)}`;
    });
  }

  /* ---------- Theme ---------- */
  function applyTheme() {
    document.documentElement.setAttribute("data-theme", state.theme);
    const icon = document.querySelector(".theme-icon");
    if (icon) icon.textContent = state.theme === "dark" ? "☾" : "☀";
  }

  /* ---------- Export / Import / Reset ---------- */
  function exportBackup() {
    const blob = new Blob([JSON.stringify(state, null, 2)], {
      type: "application/json",
    });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `engineering-roadmap-backup-${todayStr()}.json`;
    a.click();
    URL.revokeObjectURL(url);
    toast("Backup downloaded.");
  }

  function importBackup(file) {
    const reader = new FileReader();
    reader.onload = () => {
      try {
        const incoming = JSON.parse(reader.result);
        if (typeof incoming !== "object" || !incoming) throw new Error("bad file");
        state = Object.assign(defaultState(), incoming);
        saveState();
        applyTheme();
        renderRoadmap();
        refreshStats();
        toast("Backup imported.");
      } catch (e) {
        toast("Import failed - not a valid backup file.");
        console.error(e);
      }
    };
    reader.readAsText(file);
  }

  function resetProgress() {
    if (
      !confirm(
        "Reset all progress, notes, and streak? This cannot be undone. Consider exporting a backup first."
      )
    )
      return;
    state = defaultState();
    saveState();
    applyTheme();
    renderRoadmap();
    refreshStats();
    toast("Progress reset.");
  }

  /* ---------- Toast ---------- */
  let toastTimer = null;
  function toast(msg) {
    let el = document.querySelector(".toast");
    if (!el) {
      el = document.createElement("div");
      el.className = "toast";
      document.body.appendChild(el);
    }
    el.textContent = msg;
    el.classList.add("show");
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => el.classList.remove("show"), 2600);
  }

  /* ---------- Wire up ---------- */
  function init() {
    renderHeader();
    applyTheme();
    renderRoadmap();
    refreshStats();

    $("#theme-toggle").addEventListener("click", () => {
      state.theme = state.theme === "dark" ? "light" : "dark";
      applyTheme();
      saveState();
    });

    $("#export-btn").addEventListener("click", exportBackup);
    $("#reset-btn").addEventListener("click", resetProgress);

    const fileInput = $("#import-file");
    $("#import-btn").addEventListener("click", () => fileInput.click());
    fileInput.addEventListener("change", (e) => {
      if (e.target.files && e.target.files[0]) importBackup(e.target.files[0]);
      e.target.value = "";
    });
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", init);
  } else {
    init();
  }
})();
