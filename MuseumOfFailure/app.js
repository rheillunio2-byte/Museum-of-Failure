/* Museum of Failure — prototype behaviour.
   No build step, no dependencies. Submissions are stored in this browser only (localStorage). */

const REQUIRED = ["slug", "title", "cat", "year", "kind"], seen = new Set();
const data = MOF.exhibits.filter(d => {            // validate: skip broken records, warn in the console
  const miss = REQUIRED.filter(k => !d[k]);
  if (miss.length || seen.has(d.slug)) { console.warn("Exhibit skipped (" + (miss.length ? "missing " + miss.join(", ") : "duplicate slug") + "):", d); return false; }
  seen.add(d.slug); return true;
}).map((d, id) => ({org: "Unknown", sum: "", attempt: "", outcome: "", why: "", factors: [], events: null, lessons: [], sources: [], ...d, id}));   // id = stable catalogue number (id + 1); content lives in data.js
const ex = MOF.exhibitions, gl = k => MOF.tags[k] || k;

const $ = (s, r = document) => r.querySelector(s);
const $$ = (s, r = document) => [...r.querySelectorAll(s)];
const pad = (n, l = 2) => String(n).padStart(l, "0");
const reduced = () => matchMedia("(prefers-reduced-motion: reduce)").matches;
const root = document.documentElement;

const rows = $("#rows"), count = $("#count"), dialog = $("#dialog"), detail = $("#detail"), toast = $("#toast");
const header = $("header"), menuBtn = $("#menuToggle"), nav = $("#nav");
const overlay = $("#search"), q = $("#q"), results = $("#results"), searchStatus = $("#searchStatus"), searchOpenBtn = $("#searchOpen");

/* Scroll lock shared by the dialog and search overlay (scrollbar-gutter keeps layout steady) */
let locks = 0;
const lock = () => { if (locks++ === 0) root.classList.add("is-locked"); };
const unlock = () => { if (locks > 0 && --locks === 0) root.classList.remove("is-locked"); };

/* Clicks that start and end on the backdrop (not drags that merely end there) */
function onBackdrop(el, fn) {
  let down = false;
  el.addEventListener("pointerdown", e => { down = e.target === el; });
  el.addEventListener("click", e => { if (down && e.target === el) fn(); down = false; });
}

/* Toast ----------------------------------------------------------------- */
let toastTimer;
function show(msg) {
  clearTimeout(toastTimer);
  toast.textContent = msg;
  toast.classList.add("show");
  toastTimer = setTimeout(() => toast.classList.remove("show"), 2800);
}

/* Collection ------------------------------------------------------------ */
let filter = "all", order = "new", swapTimer, endTimer;

const ORDERS = [["new","Newest ↓","newest first"],["old","Oldest ↑","oldest first"],["title","Title A–Z","title A to Z"],["cat","Category","category"]];
function sorted() {
  const t = (a, b) => a.title.localeCompare(b.title);
  const f = {new:(a,b)=>b.year-a.year||a.id-b.id, old:(a,b)=>a.year-b.year||a.id-b.id, title:t, cat:(a,b)=>a.cat.localeCompare(b.cat)||t(a,b)}[order];
  return [...data].sort(f);
}

function rowEl(d, i) {
  const li = document.createElement("li");
  li.style.setProperty("--i", i);
  const b = document.createElement("button");
  b.type = "button";
  b.className = "row";
  b.dataset.id = d.id;
  b.setAttribute("aria-haspopup", "dialog");
  b.innerHTML = `<span class="num">${pad(d.id + 1, 3)}</span><span><strong>${esc(d.title)}</strong><small>${esc(d.cat)} · ${esc(d.org)} · ${d.year}</small></span><span class="status">${d.kind === "documented" ? "DOCUMENTED" : "STORY"}</span><span class="go" aria-hidden="true">↗</span>`;
  li.append(b);
  return li;
}

function esc(s) {
  return String(s).replace(/[&<>"']/g, c => ({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
}

function buildRows() {
  const list = sorted().filter(d => filter === "all" || d.cat === filter);
  if (list.length) {
    rows.replaceChildren(...list.map(rowEl));
  } else {
    const li = document.createElement("li");
    li.className = "empty";
    li.textContent = "Nothing on view in this field yet. Choose another field, or add the first story.";
    rows.replaceChildren(li);
  }
  count.textContent = pad(list.length) + (list.length === 1 ? " OBJECT" : " OBJECTS");
}

/* Fade out → swap → fade in, animating the list height so nothing below jumps */
function updateRows() {
  clearTimeout(swapTimer); clearTimeout(endTimer);
  if (reduced()) { buildRows(); rows.className = ""; rows.style.height = ""; return; }
  const from = rows.offsetHeight;
  rows.style.height = from + "px";
  rows.className = "is-animating is-leaving";
  swapTimer = setTimeout(() => {
    buildRows();
    rows.style.height = "auto";
    const to = rows.offsetHeight;
    rows.style.height = from + "px";
    rows.offsetHeight;                       // commit start height before transitioning
    rows.className = "is-animating is-entering";
    rows.style.height = to + "px";
    endTimer = setTimeout(() => { rows.className = ""; rows.style.height = ""; }, 700);
  }, 160);
}

const cats = [...new Set(data.map(d => d.cat))].sort();
[["all", "All " + pad(data.length)], ...cats.map(c => [c, c + " " + pad(data.filter(d => d.cat === c).length)])].forEach(([k, l]) => {
  const b = document.createElement("button");
  b.type = "button"; b.dataset.filter = k; b.textContent = l; b.setAttribute("aria-pressed", String(k === "all"));
  if (k === "all") b.className = "active";
  $("#filters").insertBefore(b, $("#sort"));
});
$$("[data-filter]").forEach(b => b.addEventListener("click", () => {
  if (b.dataset.filter === filter) return;
  $$("[data-filter]").forEach(x => { x.classList.remove("active"); x.setAttribute("aria-pressed", "false"); });
  b.classList.add("active");
  b.setAttribute("aria-pressed", "true");
  filter = b.dataset.filter;
  updateRows();
}));

$("#sort").addEventListener("click", e => {
  const i = (ORDERS.findIndex(o => o[0] === order) + 1) % ORDERS.length;
  order = ORDERS[i][0];
  e.currentTarget.textContent = ORDERS[i][1];
  e.currentTarget.setAttribute("aria-label", `Sort order: ${ORDERS[i][2]}. Activate to change.`);
  updateRows();
  show("Sorted by " + ORDERS[i][2]);
});

buildRows();
rows.addEventListener("click", e => {
  const b = e.target.closest(".row");
  if (b) openExhibit(+b.dataset.id, b);
});
$$(".art").forEach(b => b.addEventListener("click", () => openExhibit(+b.dataset.id, b)));

/* Exhibitions, statistics, timeline, lessons (all derived from data.js) ---- */
const chips = (el, items, on) => {
  items.forEach(([k, l], i) => {
    const b = document.createElement("button");
    b.type = "button"; b.textContent = l; b.setAttribute("aria-pressed", String(i === 0));
    if (i === 0) b.className = "active";
    b.addEventListener("click", () => {
      $$("button", el).forEach(x => { x.classList.remove("active"); x.setAttribute("aria-pressed", "false"); });
      b.classList.add("active"); b.setAttribute("aria-pressed", "true"); on(k);
    });
    el.append(b);
  });
};
const hitBtn = d => `<button type="button" class="hit" data-open="${d.id}"><span>${esc(d.title)}</span><small>${esc(d.cat)} · ${d.year}</small></button>`;

const cards = $(".cards");
ex.forEach((x, i) => {
  const n = x.members.length, b = document.createElement("button");
  b.type = "button"; b.className = x.tone; b.dataset.ex = i; b.setAttribute("aria-haspopup", "dialog");
  b.innerHTML = `<small>EXHIBITION ${pad(i + 1)} / 2026</small><strong>${esc(x.title)}</strong><span>${n} ${n === 1 ? "object" : "objects"} · On view ↗</span>`;
  cards.append(b);
});
cards.addEventListener("click", e => { const b = e.target.closest("[data-ex]"); if (b) openExhibition(+b.dataset.ex, b); });

const docs = data.filter(d => d.kind === "documented");
const yrs = docs.map(d => d.year);
$("#statList").innerHTML = [
  [docs.length, "documented exhibits"], [data.length - docs.length, "first-person stories"],
  [cats.length, "categories"], [ex.length, "curated exhibitions"],
  [yrs.length ? Math.min(...yrs) + "–" + Math.max(...yrs) : "–", "years covered by documented cases"]
].map(([n, l]) => `<div><dt>${esc(l)}</dt><dd>${esc(n)}</dd></div>`).join("");

function renderTimeline(cat) {
  const list = docs.filter(d => cat === "all" || d.cat === cat).sort((a, b) => a.year - b.year);
  $("#tl").innerHTML = list.map(d => `<li><b>${d.year}</b><div>${hitBtn(d)}<p>${esc(d.sum)}</p></div></li>`).join("") || '<li class="empty">No documented exhibits in this category.</li>';
}
chips($("#tlFilters"), [["all", "All"], ...[...new Set(docs.map(d => d.cat))].sort().map(c => [c, c])], renderTimeline);
renderTimeline("all");

function renderLessons(tag) {
  $("#lessonList").innerHTML = data.filter(d => d.factors.some(f => f[0] === tag)).map(d =>
    `<li><b>${d.kind === "documented" ? "DOC" : "STORY"}</b><div>${hitBtn(d)}<p>${esc(d.factors.find(f => f[0] === tag)[1])}</p></div></li>`).join("");
}
const tagKeys = Object.keys(MOF.tags).filter(t => data.some(d => d.factors.some(f => f[0] === t)));
chips($("#lessonFilters"), tagKeys.map(t => [t, `${gl(t)} ${pad(data.filter(d => d.factors.some(f => f[0] === t)).length)}`]), renderLessons);
renderLessons(tagKeys[0]);

/* Field notes: editorial commentary, read in the same dialog ---------------- */
const notes = MOF.notes;
$("#noteList").innerHTML = notes.map((n, i) => `<button type="button" class="noteRow" data-note="${i}" aria-haspopup="dialog"><span>${pad(i + 1)}</span><b>${esc(n.title)}</b><span aria-hidden="true">↗</span></button>`).join("");
function openNote(i, from) {
  const n = notes[i];
  if (!n) return;
  if (!dialog.open) opener = from || document.activeElement;
  const rel = n.related.map(k => data.find(d => d.slug === k)).filter(Boolean);
  const nav = [[i - 1, "Previous note"], [i + 1, "Next note"]].filter(p => notes[p[0]]).map(p => `<button type="button" class="chip" data-note="${p[0]}">${p[1]}</button>`).join("");
  dOpen(`<h2 id="detailTitle">${esc(n.title)}</h2><p class="evid">Editorial commentary. This is the curator’s interpretation, not historical documentation.</p>${n.body.map(t => `<p class="bodyp">${esc(t)}</p>`).join("")}<h3>EXHIBITS REFERRED TO</h3><div class="rel">${rel.map(hitBtn).join("")}</div><div class="noteNav">${nav}</div>`, `FIELD NOTE ${pad(i + 1)}`);
}
document.addEventListener("click", e => { const b = e.target.closest("[data-note]"); if (b) openNote(+b.dataset.note, b); });
document.addEventListener("click", e => { const b = e.target.closest("[data-open]"); if (b) openExhibit(+b.dataset.open, b); });

/* Exhibit record dialog -------------------------------------------------- */
let opener = null, closing = false;

function dOpen(html, meta) {
  const fresh = !dialog.open;
  $("#dmeta").textContent = meta;
  detail.innerHTML = html;
  detail.scrollTop = 0;
  if (fresh) { lock(); dialog.showModal(); requestAnimationFrame(() => dialog.classList.add("is-open")); }
  else { const h = $("#detailTitle"); h.tabIndex = -1; h.focus({preventScroll: true}); }
}
const related = d => {
  const t = new Set(d.factors.map(f => f[0]));
  return data.filter(x => x !== d).map(x => [x, x.factors.filter(f => t.has(f[0])).length + (x.cat === d.cat ? .5 : 0)])
    .filter(p => p[1] > 0).sort((a, b) => b[1] - a[1]).slice(0, 3).map(p => p[0]);
};

function openExhibit(id, from) {
  const d = data[id];
  if (!d) return;
  if (!dialog.open) opener = from || document.activeElement;
  const doc = d.kind === "documented", rel = related(d);
  const sec = (h, b) => b ? `<h3>${h}</h3>${b}` : "";
  const para = t => t ? `<p>${esc(t)}</p>` : "";
  dOpen(`<h2 id="detailTitle">${esc(d.title)}</h2>
    <p class="evid">${doc ? "Documented record. Factors and lessons are the curator’s interpretation." : "A first-person story. It has not been independently documented."}</p>
    <p class="org">${esc(d.org)}</p>
    ${sec("BACKGROUND AND OBJECTIVE", para(d.attempt))}${sec("WHAT HAPPENED", para(d.outcome))}${sec("WHY IT FAILED", para(d.why))}
    ${d.factors.length ? `<h3>WHAT WENT WRONG · INTERPRETATION</h3><ul class="factors">${d.factors.map(f => `<li><b>${esc(gl(f[0]))}</b>${esc(f[1])}</li>`).join("")}</ul>` : ""}
    ${d.events ? `<h3>TIMELINE</h3><ol class="events">${d.events.map(e => `<li><b>${e[0]}</b>${esc(e[1])}</li>`).join("")}</ol>` : ""}
    ${d.lessons.length ? `<blockquote><small>WHAT WE CAN LEARN</small>${d.lessons.map(esc).join("<br>")}</blockquote>` : ""}
    ${d.sources.length ? `<h3>SOURCES</h3><ul class="src">${d.sources.map(x => `<li>${esc(x)}</li>`).join("")}</ul>` : ""}
    ${rel.length ? `<h3>RELATED EXHIBITS</h3><div class="rel">${rel.map(hitBtn).join("")}</div>` : ""}`,
    `${pad(d.id + 1, 3)} / ${d.cat} / ${d.year}`);
}

function openExhibition(i, from) {
  const x = ex[i], m = x.members.map(k => data.find(d => d.slug === k)).filter(Boolean);
  if (!dialog.open) opener = from || document.activeElement;
  dOpen(`<h2 id="detailTitle">${esc(x.title)}</h2><p>${esc(x.intro)}</p><h3>${m.length} EXHIBITS</h3><div class="rel">${m.map(hitBtn).join("")}</div>`, `EXHIBITION ${pad(i + 1)}`);
}

function closeExhibit() {
  if (!dialog.open || closing) return;
  closing = true;
  if (reduced()) { dialog.close(); return; }
  dialog.classList.remove("is-open");
  setTimeout(() => { if (dialog.open) dialog.close(); }, 280);
}

dialog.addEventListener("cancel", e => { e.preventDefault(); closeExhibit(); });   // Escape
dialog.addEventListener("close", () => {
  closing = false;
  dialog.classList.remove("is-open");
  unlock();
  const back = opener && document.contains(opener) ? opener : searchOpenBtn;
  back.focus({preventScroll: true});
  opener = null;
});
$("#close").addEventListener("click", closeExhibit);
onBackdrop(dialog, closeExhibit);

/* Search overlay --------------------------------------------------------- */
let searchReturn = null;
const isSearchOpen = () => overlay.classList.contains("open");

function openSearch() {
  if (isSearchOpen()) return;
  closeMenu();
  searchReturn = document.activeElement;
  overlay.inert = false;
  overlay.classList.add("open");
  lock();
  renderResults();
  q.focus({preventScroll: true});
  q.select();
}

function closeSearch(restore = true) {
  if (!isSearchOpen()) return;
  overlay.classList.remove("open");
  overlay.inert = true;
  unlock();
  if (restore && searchReturn) searchReturn.focus({preventScroll: true});
}

const hl = (str, toks) => {
  if (!toks.length) return esc(str);
  const re = new RegExp("(" + toks.map(t => t.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")).join("|") + ")", "ig");
  return String(str).split(re).map((p, i) => i % 2 ? `<mark>${esc(p)}</mark>` : esc(p)).join("");
};

function renderResults() {
  const raw = q.value.trim(), toks = raw.toLowerCase().split(/\s+/).filter(Boolean);
  results.replaceChildren();
  if (!toks.length) {
    searchStatus.textContent = "Type to search titles, fields, organisations and lessons. Or try:";
    [...cats, ...Object.values(MOF.tags).slice(0, 3)].forEach(t => {
      const b = document.createElement("button");
      b.type = "button"; b.className = "chip"; b.textContent = t;
      b.addEventListener("click", () => { q.value = t; renderResults(); q.focus(); });
      results.append(b);
    });
    return;
  }
  const hits = data.map(d => {
    const fac = d.factors.map(f => gl(f[0]) + " " + f[1]).join(" ");
    const hay = [d.title, d.cat, d.org, d.year, d.sum, d.attempt, d.outcome, d.why || "", d.lessons.join(" "), fac].join(" ").toLowerCase();
    if (!toks.every(t => hay.includes(t))) return null;
    const score = toks.reduce((n, t) => n + (d.title.toLowerCase().includes(t) ? 3 : 0) + ((d.cat + " " + d.org).toLowerCase().includes(t) ? 2 : 0) + (fac.toLowerCase().includes(t) ? 2 : 1), 0);
    return [d, score];
  }).filter(Boolean).sort((a, b) => b[1] - a[1] || a[0].id - b[0].id).map(h => h[0]);
  const nh = notes.map((n, i) => [n, i]).filter(([n]) => toks.every(t => (n.title + " " + n.body.join(" ")).toLowerCase().includes(t)));
  const total = hits.length + nh.length;
  searchStatus.textContent = pad(total) + (total === 1 ? " RESULT" : " RESULTS");
  if (!total) {
    const box = document.createElement("div");
    box.className = "noresult";
    const strong = document.createElement("strong");
    strong.textContent = `Nothing on view for “${raw}”.`;
    const p = document.createElement("p");
    p.textContent = "Try a field such as “engineering” or “research”, an organisation, or a single word like “data”.";
    box.append(strong, p);
    results.append(box);
    return;
  }
  hits.forEach((d, i) => {
    const b = document.createElement("button");
    b.type = "button";
    b.className = "hit";
    b.style.setProperty("--i", i);
    b.innerHTML = `<span>${hl(d.title, toks)}</span><small>${hl(d.cat, toks)} · ${hl(d.org, toks)} · ${d.year}</small>`;
    b.addEventListener("click", () => { closeSearch(false); openExhibit(d.id, searchOpenBtn); });
    results.append(b);
  });
  nh.forEach(([n, i]) => {
    const b = document.createElement("button");
    b.type = "button";
    b.className = "hit";
    b.innerHTML = `<span>${hl(n.title, toks)}</span><small>FIELD NOTE · COMMENTARY</small>`;
    b.addEventListener("click", () => { closeSearch(false); openNote(i, searchOpenBtn); });
    results.append(b);
  });
}

searchOpenBtn.addEventListener("click", openSearch);
$("#searchClose").addEventListener("click", () => closeSearch());
onBackdrop(overlay, () => closeSearch());
q.addEventListener("input", renderResults);
overlay.addEventListener("keydown", e => {
  const hits = $$(".hit", results);
  if (e.key === "Enter" && e.target === q && hits[0]) { e.preventDefault(); hits[0].click(); }
  if (e.key === "ArrowDown" || e.key === "ArrowUp") {
    const all = [q, ...hits], i = all.indexOf(document.activeElement);
    if (i === -1) return;
    e.preventDefault();
    const next = e.key === "ArrowDown" ? Math.min(i + 1, all.length - 1) : Math.max(i - 1, 0);
    all[next].focus();
  }
  if (e.key === "Tab") {                       // keep focus inside the overlay
    const f = [$("#searchClose"), q, ...hits].filter(Boolean);
    const first = f[0], last = f[f.length - 1];
    if (e.shiftKey && document.activeElement === first) { e.preventDefault(); last.focus(); }
    else if (!e.shiftKey && document.activeElement === last) { e.preventDefault(); first.focus(); }
  }
});

/* Mobile navigation ------------------------------------------------------ */
const narrow = matchMedia("(max-width: 820px)");
function setMenu(open) {
  header.classList.toggle("menu-open", open);
  menuBtn.setAttribute("aria-expanded", String(open));
  menuBtn.textContent = open ? "Close ×" : "Menu";
}
function closeMenu() { if (header.classList.contains("menu-open")) setMenu(false); }
menuBtn.addEventListener("click", () => setMenu(!header.classList.contains("menu-open")));
nav.addEventListener("click", e => { if (e.target.closest("a")) closeMenu(); });
document.addEventListener("click", e => {
  if (header.classList.contains("menu-open") && !header.contains(e.target)) closeMenu();
});
narrow.addEventListener("change", () => { if (!narrow.matches) closeMenu(); });

document.addEventListener("keydown", e => {
  if (e.key !== "Escape") return;
  if (isSearchOpen()) closeSearch();
  else if (header.classList.contains("menu-open")) { closeMenu(); menuBtn.focus(); }
});

/* Submission form (prototype: localStorage only) ------------------------- */
const form = $("#form"), send = $(".send"), formStatus = $("#formStatus");
const KEY = "museum-exhibits";
let saving = false, resetTimer;

const readAll = () => { try { const v = JSON.parse(localStorage.getItem(KEY) || "[]"); return Array.isArray(v) ? v : []; } catch { return []; } };
const valid = c => c.type === "checkbox" ? c.checked : c.value.trim() !== "";

function setError(c, msg) {
  let err = c.closest("label").querySelector(".field-error");
  if (!err) {
    err = document.createElement("span");
    err.className = "field-error";
    err.id = "err-" + (c.name || "consent");
    err.setAttribute("aria-hidden", "true");     // announced through aria-describedby instead
    c.closest("label").append(err);
  }
  if (msg) {
    err.textContent = msg;
    err.classList.add("show");
    c.setAttribute("aria-invalid", "true");
    c.setAttribute("aria-describedby", err.id);
  } else {
    err.classList.remove("show");
    c.removeAttribute("aria-invalid");
    c.removeAttribute("aria-describedby");
  }
}

const fit = t => { t.style.height = "auto"; t.style.height = Math.min(t.scrollHeight + 1, 340) + "px"; };
$$("textarea", form).forEach(t => t.addEventListener("input", () => fit(t)));
$$("[required]", form).forEach(c => c.addEventListener(c.type === "checkbox" || c.tagName === "SELECT" ? "change" : "input", () => {
  if (c.hasAttribute("aria-invalid") && valid(c)) setError(c, "");
}));

const preview = $("#preview");
function check() {
  const fields = $$("[required]", form);
  fields.forEach(c => setError(c, valid(c) ? "" : c.dataset.error));
  const bad = fields.filter(c => !valid(c));
  if (bad.length) {
    formStatus.textContent = `Please check ${bad.length} ${bad.length === 1 ? "field" : "fields"} before continuing.`;
    bad[0].focus();
  }
  return !bad.length;
}
$("#previewBtn").addEventListener("click", () => {
  if (!check()) { preview.hidden = true; return; }
  const v = Object.fromEntries([...new FormData(form)].map(([k, x]) => [k, String(x).trim()]));
  const row = (h, t) => t ? `<h4>${h}</h4><p>${esc(t)}</p>` : "";
  preview.innerHTML = `<small>PREVIEW · SAVED ONLY IN THIS BROWSER, NOT PUBLISHED</small><h3>${esc(v.title)}</h3><p>${esc(v.category)}${v.org ? " · " + esc(v.org) : ""}</p>` +
    row("Background and objective", v.attempt) + row("What happened", v.outcome) + row("Why it failed", v.why) + row("Lessons", v.lesson) + row("Sources", v.sources) + row("Contributor", v.name);
  preview.hidden = false;
  preview.scrollIntoView({block: "nearest", behavior: reduced() ? "auto" : "smooth"});
});

form.addEventListener("submit", e => {
  e.preventDefault();
  if (saving) return;
  const fields = $$("[required]", form);
  fields.forEach(c => setError(c, valid(c) ? "" : c.dataset.error));
  const bad = fields.filter(c => !valid(c));
  if (bad.length) {
    formStatus.textContent = `Please check ${bad.length} ${bad.length === 1 ? "field" : "fields"} before saving.`;
    bad[0].focus();
    return;
  }
  formStatus.textContent = "";
  saving = true;
  clearTimeout(resetTimer);
  send.classList.add("is-saving");
  send.textContent = "Saving…";
  setTimeout(() => {
    const entry = Object.fromEntries([...new FormData(form)].map(([k, v]) => [k, String(v).trim()]));
    try {
      const all = readAll();
      entry.key = (entry.title + " " + entry.attempt).toLowerCase().replace(/\s+/g, " ");
      entry.savedAt = new Date().toISOString();
      if (all.some(x => x.key === entry.key)) {
        saving = false;
        send.classList.remove("is-saving");
        send.textContent = "Save exhibit ↗";
        show("This story is already saved in this browser.");
        return;
      }
      all.push(entry);
      localStorage.setItem(KEY, JSON.stringify(all));
    } catch {
      saving = false;
      send.classList.remove("is-saving");
      send.textContent = "Save exhibit ↗";
      show("We couldn’t save this in your browser. Storage may be blocked or full.");
      return;
    }
    form.reset();
    preview.hidden = true;
    $$("textarea", form).forEach(t => { t.style.height = ""; });
    saving = false;
    send.classList.replace("is-saving", "is-saved");
    send.textContent = "Saved in this browser ✓";
    show("Saved in this browser. Thank you for contributing.");
    resetTimer = setTimeout(() => { send.classList.remove("is-saved"); send.textContent = "Save exhibit ↗"; }, 2600);
  }, reduced() ? 0 : 380);
});

/* Scroll behaviour: header state, current section, orbit drift ----------- */
const art = $(".art");
let ticking = false;
function onScroll() {
  if (ticking) return;
  ticking = true;
  requestAnimationFrame(() => {
    ticking = false;
    header.classList.toggle("scrolled", scrollY > 8);
    if (art && !reduced()) {
      const r = art.getBoundingClientRect(), vh = innerHeight;
      const p = Math.max(-1, Math.min(1, (r.top + r.height / 2 - vh / 2) / vh));
      art.style.setProperty("--spin", (p * -8).toFixed(2) + "deg");
    }
  });
}
addEventListener("scroll", onScroll, {passive: true});
onScroll();

if ("IntersectionObserver" in window) {
  const links = $$("nav a[href^='#']").filter(a => a.hash.length > 1);
  const live = new Set();
  const spy = new IntersectionObserver(entries => {
    entries.forEach(en => en.isIntersecting ? live.add(en.target.id) : live.delete(en.target.id));
    const current = links.find(a => live.has(a.hash.slice(1)));
    links.forEach(a => a === current ? a.setAttribute("aria-current", "true") : a.removeAttribute("aria-current"));
  }, {rootMargin: "-35% 0px -60% 0px"});
  links.forEach(a => { const s = $(a.hash); if (s) spy.observe(s); });

  if (!reduced()) {
    const targets = $$("main section:not(.hero) > *");
    targets.forEach(el => el.classList.add("reveal"));
    const io = new IntersectionObserver(entries => {
      let n = 0;
      entries.filter(en => en.isIntersecting).forEach(en => {
        const el = en.target;
        el.style.transitionDelay = Math.min(n++, 4) * 70 + "ms";
        el.classList.add("in");
        io.unobserve(el);
        setTimeout(() => { el.classList.remove("reveal", "in"); el.style.transitionDelay = ""; }, 1500);
      });
    }, {rootMargin: "0px 0px -8% 0px", threshold: .08});
    targets.forEach(el => io.observe(el));
  }
}
