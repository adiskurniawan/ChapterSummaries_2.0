/* script_chat.js — Chat_0004 viewer engine (revised, additive).
   Document-wide search + match navigation + TOC hit badges (preserved).
   NEW (learned from reference script.js, adapted to this project):
   - Three-state column sorting with stable row UIDs; reorders existing
     nodes (no cloning / innerHTML clearing) so IDs, anchors, highlight
     snapshots, sticky columns and striping are preserved.
   - Locale-aware numeric comparison (Rp / thousands dots / % / decimals).
   - Public config API: window.tvConfig + window.setTvSearchConfig().
   - currentScript-based base detection for the SheetJS loader fallbacks.
   Pre-paint theme initializer first, then the interaction engine. */
(function(){try{var m=localStorage.getItem('uiMode');if(m==='dark')document.documentElement.setAttribute('data-theme','dark');else if(m==='light')document.documentElement.setAttribute('data-theme','light');}catch(e){}})();

(function () {
'use strict';
var doc = document, root = doc.documentElement;
var header = doc.getElementById('stickyMainHeader');
var tocBar = doc.getElementById('tocBar');
var progressFill = doc.getElementById('tocProgressFill');
var backToTop = doc.getElementById('backToTop');
var fadeL = doc.querySelector('.toc-fade.left');
var fadeR = doc.querySelector('.toc-fade.right');
var watermark = doc.querySelector('.hero-watermark');
var searchBox = doc.getElementById('searchBox');
var searchWrap = doc.getElementById('searchWrap');
var searchCount = doc.getElementById('searchCount');
var searchClear = doc.getElementById('searchClear');
var modeBtn = doc.getElementById('modeBtn');
var modeIcon = doc.getElementById('modeIcon');
var reduceMotion = false;
try { reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches; } catch (e) {}
var links = tocBar ? Array.prototype.slice.call(tocBar.querySelectorAll('a[href^="#"]')) : [];
var targets = links.map(function (a) { return doc.getElementById(a.getAttribute('href').slice(1)); });
var activeId = null, headerH = 96;

/* ---------- robust script base detection (learned) ---------- */
function detectScriptBase() {
  try {
    var cs = doc.currentScript;
    if (cs && cs.src) return cs.src.replace(/[^\/]*$/, '');
  } catch (e) {}
  try {
    var list = doc.getElementsByTagName('script');
    for (var i = list.length - 1; i >= 0; i--) {
      var src = list[i].src || '';
      if (/script_chat\.js(\?.*)?$/.test(src) || src.indexOf('/assets/script_chat.js') !== -1)
        return src.replace(/[^\/]*$/, '');
    }
  } catch (e) {}
  try {
    var l = location;
    return l.origin + l.pathname.substring(0, l.pathname.lastIndexOf('/') + 1);
  } catch (e) { return ''; }
}
function joinUrl(base, rel) {
  try { if (!base) return rel; return new URL(rel, base).href; }
  catch (e) { return base ? base.replace(/\/?$/, '/') + rel.replace(/^\//, '') : rel; }
}
var SCRIPT_BASE = detectScriptBase();

/* ---------- public config API (learned, adapted) ---------- */
var tvDefaults = { highlight: true, debounceMs: 150, chunkSize: 300 };
window.tvConfig = window.tvConfig || {};
for (var cfgKey in tvDefaults)
  if (!(cfgKey in window.tvConfig)) window.tvConfig[cfgKey] = tvDefaults[cfgKey];
window.setTvSearchConfig = function (cfg) {
  try {
    if (!cfg || typeof cfg !== 'object') return;
    if (typeof cfg.highlight === 'boolean') window.tvConfig.highlight = cfg.highlight;
    if (typeof cfg.debounceMs === 'number' && isFinite(cfg.debounceMs))
      window.tvConfig.debounceMs = Math.max(0, Math.min(2000, cfg.debounceMs));
    if (typeof cfg.chunkSize === 'number' && isFinite(cfg.chunkSize))
      window.tvConfig.chunkSize = Math.max(50, cfg.chunkSize); /* stored for API parity */
    applyHighlightMode();
  } catch (e) {}
};
function applyHighlightMode() {
  var main = doc.getElementById('mainContent');
  if (main) main.classList.toggle('no-highlight', window.tvConfig.highlight === false);
}

function syncHeader() {
  if (!header) return;
  headerH = header.offsetHeight || 96;
  root.style.setProperty('--tv-header-h', headerH + 'px');
}
try {
  if (window.ResizeObserver && header) new ResizeObserver(function () { syncHeader(); requestTick(); }).observe(header);
} catch (e) {}
syncHeader();

function scrollToY(top, smooth) {
  var opts = { top: Math.max(0, top), behavior: (smooth && !reduceMotion) ? 'smooth' : 'auto' };
  try { window.scrollTo(opts); } catch (e) { window.scrollTo(0, opts.top); }
}
function pageY() { return window.pageYOffset || root.scrollTop || 0; }
function updateFades() {
  if (!tocBar || !fadeL || !fadeR) return;
  var m = tocBar.scrollWidth - tocBar.clientWidth;
  fadeL.style.opacity = tocBar.scrollLeft > 4 ? 1 : 0;
  fadeR.style.opacity = (m > 0 && tocBar.scrollLeft < m - 4) ? 1 : 0;
}

/* ---------- scroll spy ---------- */
function tick() {
  var y = pageY();
  if (header) header.classList.toggle('scrolled', y > 4);
  if (backToTop) backToTop.classList.toggle('show', y > 200);
  var max = root.scrollHeight - window.innerHeight;
  if (progressFill) progressFill.style.width = (max > 0 ? Math.min(100, (y / max) * 100) : 0) + '%';
  if (watermark && !reduceMotion) watermark.style.transform = 'translateY(' + (y * 0.12) + 'px) rotate(-8deg)';
  updateFades();
  if (!links.length) return;
  var line = y + headerH + 20, best = null, bestTop = -Infinity;
  for (var i = 0; i < links.length; i++) {
    var t = targets[i];
    if (!t) continue;
    if (t.style && t.style.display === 'none') continue;
    var r = t.getBoundingClientRect();
    if (r.height === 0 && r.width === 0) continue;
    var top = r.top + y;
    if (top <= line && top > bestTop) { bestTop = top; best = links[i]; }
  }
  var id = best ? best.getAttribute('href').slice(1) : null;
  if (id !== activeId) {
    activeId = id;
    links.forEach(function (a) {
      var on = a.getAttribute('href').slice(1) === id;
      a.classList.toggle('toc-active', on);
      if (on) a.setAttribute('aria-current', 'location'); else a.removeAttribute('aria-current');
    });
  }
  if (best && tocBar.scrollWidth > tocBar.clientWidth) {
    var lr = best.getBoundingClientRect();
    var br = tocBar.getBoundingClientRect();
    if (lr.left < br.left || lr.right > br.right) {
      try { best.scrollIntoView({ behavior: reduceMotion ? 'auto' : 'smooth', inline: 'center', block: 'nearest' }); } catch (e) {}
    }
  }
}
var ticking = false;
function requestTick() {
  if (ticking) return;
  ticking = true;
  requestAnimationFrame(function () { ticking = false; try { tick(); } catch (e) {} });
}
window.addEventListener('scroll', requestTick, { passive: true });
window.addEventListener('resize', function () { syncHeader(); requestTick(); }, { passive: true });
if (tocBar) tocBar.addEventListener('scroll', updateFades, { passive: true });

/* ---------- delegated anchor clicks ---------- */
doc.addEventListener('click', function (e) {
  var a = e.target && e.target.closest ? e.target.closest('a[href^="#"]') : null;
  if (!a) return;
  var id = a.getAttribute('href').slice(1);
  if (!id) return;
  e.preventDefault();
  if (id === 'daftar-isi') {
    scrollToY(0, true);
    if (header) {
      header.classList.remove('pulse'); void header.offsetWidth; header.classList.add('pulse');
      setTimeout(function () { header.classList.remove('pulse'); }, 1000);
    }
  } else if (id === 'top') {
    scrollToY(0, true);
  } else {
    var target = doc.getElementById(id);
    if (!target) return;
    var top = target.getBoundingClientRect().top + pageY();
    scrollToY(top - headerH - 5, true);
    try { target.setAttribute('tabindex', '-1'); target.focus({ preventScroll: true }); } catch (err) {}
  }
  try { history.replaceState(null, '', '#' + id); } catch (err) {}
  try { if (doc.activeElement === a) a.blur(); } catch (err) {}
});

/* ---------- TOC keyboard nav ---------- */
if (tocBar) tocBar.addEventListener('keydown', function (e) {
  var idx = links.indexOf(doc.activeElement);
  if (idx === -1) return;
  var next = null;
  if (e.key === 'ArrowRight') next = links[Math.min(links.length - 1, idx + 1)];
  else if (e.key === 'ArrowLeft') next = links[Math.max(0, idx - 1)];
  else if (e.key === 'Home') next = links[0];
  else if (e.key === 'End') next = links[links.length - 1];
  if (next) {
    e.preventDefault(); next.focus();
    try { next.scrollIntoView({ behavior: reduceMotion ? 'auto' : 'smooth', inline: 'center', block: 'nearest' }); } catch (err) {}
  }
});

/* ---------- Theme ---------- */
function systemDark() {
  try { return window.matchMedia('(prefers-color-scheme: dark)').matches; } catch (e) { return false; }
}
function isDark() {
  var attr = root.getAttribute('data-theme');
  if (attr === 'dark') return true;
  if (attr === 'light') return false;
  return systemDark();
}
function syncThemeUI() {
  var dark = isDark();
  if (modeBtn) modeBtn.setAttribute('aria-pressed', dark ? 'true' : 'false');
  if (modeIcon) modeIcon.setAttribute('href', dark ? '#i-sun' : '#i-moon');
  if (modeBtn) modeBtn.title = dark ? 'Switch to light theme' : 'Switch to dark theme';
}
if (modeBtn) modeBtn.addEventListener('click', function () {
  var dark = !isDark();
  root.setAttribute('data-theme', dark ? 'dark' : 'light');
  try { localStorage.setItem('uiMode', dark ? 'dark' : 'light'); } catch (e) {}
  syncThemeUI();
  toast(dark ? 'Dark theme enabled' : 'Light theme enabled', 'info');
});
try {
  var mq = window.matchMedia('(prefers-color-scheme: dark)');
  var onSys = function () { if (!root.getAttribute('data-theme')) syncThemeUI(); };
  if (mq.addEventListener) mq.addEventListener('change', onSys); else if (mq.addListener) mq.addListener(onSys);
} catch (e) {}
syncThemeUI();

/* ---------- toasts ---------- */
var toastRoot = doc.getElementById('toastRoot');
function toast(msg, type) {
  if (!toastRoot) return;
  type = type || 'info';
  while (toastRoot.children.length >= 3) toastRoot.removeChild(toastRoot.firstChild);
  var el = doc.createElement('div');
  el.className = 'toast ' + type;
  var icon = type === 'success' ? 'i-check' : (type === 'warn' ? 'i-alert' : 'i-info');
  el.innerHTML = '<svg class="icon" aria-hidden="true"><use href="#' + icon + '"/></svg>';
  var span = doc.createElement('span'); span.textContent = msg; el.appendChild(span);
  toastRoot.appendChild(el);
  requestAnimationFrame(function () { el.classList.add('on'); });
  var life = Math.min(5000, 1800 + msg.length * 22);
  var to = setTimeout(dismiss, life);
  function dismiss() {
    clearTimeout(to);
    el.classList.remove('on');
    setTimeout(function () { if (el.parentNode) el.parentNode.removeChild(el); }, 220);
  }
  el.addEventListener('click', dismiss, { passive: true });
}

/* ---------- clipboard + modal ---------- */
function copyText(text) {
  return new Promise(function (resolve, reject) {
    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(text).then(resolve, function () { legacy(); });
    } else legacy();
    function legacy() {
      try {
        var ta = doc.createElement('textarea');
        ta.value = text; ta.setAttribute('readonly', '');
        ta.style.position = 'fixed'; ta.style.left = '-9999px';
        doc.body.appendChild(ta); ta.select();
        var ok = doc.execCommand('copy');
        doc.body.removeChild(ta);
        ok ? resolve() : reject(new Error('copy failed'));
      } catch (err) { reject(err); }
    }
  });
}
function showCopyModal(text, title) {
  var old = doc.getElementById('copyModal'); if (old) old.remove();
  var overlay = doc.createElement('div');
  overlay.id = 'copyModal'; overlay.className = 'copy-modal';
  var panel = doc.createElement('div'); panel.className = 'copy-panel';
  panel.setAttribute('role', 'dialog'); panel.setAttribute('aria-modal', 'true');
  var head = doc.createElement('header');
  var strong = doc.createElement('strong'); strong.textContent = title || 'Copy text';
  var close = doc.createElement('button'); close.type = 'button';
  close.innerHTML = '<svg class="icon" aria-hidden="true"><use href="#i-x"/></svg>Close';
  close.addEventListener('click', function () { overlay.remove(); });
  head.appendChild(strong); head.appendChild(close);
  var ta = doc.createElement('textarea'); ta.value = text; ta.setAttribute('aria-label', 'Text to copy');
  var row = doc.createElement('div'); row.className = 'row';
  var sel = doc.createElement('button'); sel.type = 'button'; sel.textContent = 'Select All';
  sel.addEventListener('click', function () { ta.focus(); ta.select(); });
  var cp = doc.createElement('button'); cp.type = 'button'; cp.className = 'btn-primary'; cp.textContent = 'Copy';
  cp.addEventListener('click', function () {
    copyText(ta.value).then(function () { toast('Copied to clipboard', 'success'); overlay.remove(); },
      function () { toast('Copy failed — copy manually from the text box', 'warn'); });
  });
  var dl = doc.createElement('button'); dl.type = 'button';
  dl.innerHTML = '<svg class="icon" aria-hidden="true"><use href="#i-dl"/></svg>Download';
  dl.addEventListener('click', function () {
    try {
      var blob = new Blob([ta.value], { type: 'text/plain;charset=utf-8' });
      var url = URL.createObjectURL(blob);
      var a = doc.createElement('a'); a.href = url; a.download = 'ngo-kerja-sama-perseorangan.txt';
      doc.body.appendChild(a); a.click(); a.remove(); URL.revokeObjectURL(url);
      toast('Text file downloaded', 'success');
    } catch (err) { toast('Download failed', 'warn'); }
  });
  row.appendChild(sel); row.appendChild(cp); row.appendChild(dl);
  panel.appendChild(head); panel.appendChild(ta); panel.appendChild(row);
  overlay.appendChild(panel); doc.body.appendChild(overlay);
  overlay.addEventListener('click', function (e) { if (e.target === overlay) overlay.remove(); });
  ta.focus(); ta.select();
}

/* ---------- per-table toolbar: Copy + Excel ---------- */
function sanitizeFileName(name) {
  try {
    if (!name) return 'table';
    return String(name).trim().replace(/[\/\\:*?"<>|]/g, '').replace(/\s+/g, ' ').slice(0, 120) || 'table';
  } catch (e) { return 'table'; }
}
function downloadBlob(blob, filename) {
  try {
    var url = URL.createObjectURL(blob);
    var a = doc.createElement('a');
    a.href = url; a.download = sanitizeFileName(filename);
    doc.body.appendChild(a); a.click(); a.remove();
    URL.revokeObjectURL(url);
    return true;
  } catch (e) { return false; }
}
function getTableFromBtn(btn) {
  var shell = btn && btn.closest ? btn.closest('.table-shell') : null;
  return shell ? shell.querySelector('table') : null;
}
function tableTitle(table) {
  var t = table.getAttribute('aria-label');
  if (t && t.trim()) return t.trim();
  var sec = table.closest('.doc-section');
  var h = sec && sec.querySelector('h2');
  return h ? h.textContent.replace(/\s+/g, ' ').trim() : 'Table';
}
function tableCaption(table) {
  var c = table.getAttribute('data-caption');
  return (c && c.trim()) ? c.trim() : tableTitle(table);
}
function tableAOA(table) {
  var aoa = [];
  for (var r = 0; r < table.rows.length; r++) {
    var row = [];
    for (var c = 0; c < table.rows[r].cells.length; c++) {
      row.push((table.rows[r].cells[c].textContent || '').replace(/\s+/g, ' ').trim());
    }
    aoa.push(row);
  }
  return aoa;
}
function flashCopied(btn) {
  var span = btn.querySelector('span');
  var use = btn.querySelector('use');
  var oldLabel = span ? span.textContent : '';
  btn.classList.add('copied');
  if (span) span.textContent = 'Copied';
  if (use) use.setAttribute('href', '#i-check');
  setTimeout(function () {
    btn.classList.remove('copied');
    if (span) span.textContent = oldLabel;
    if (use) use.setAttribute('href', '#i-copy');
  }, 1600);
}
function copyTable(btn) {
  var table = getTableFromBtn(btn);
  if (!table) { toast('Table not found', 'warn'); return; }
  var title = tableTitle(table);
  var text = title + '\n' + tableAOA(table).map(function (r) { return r.join('\t'); }).join('\n');
  copyText(text).then(function () {
    toast('Table copied as text', 'success');
    flashCopied(btn);
  }, function () { showCopyModal(text, 'Copy table: ' + title); });
}
var xlsxPromise = null;
function loadScript(src) {
  return new Promise(function (res, rej) {
    var s = doc.createElement('script');
    s.src = src; s.async = true;
    var to = setTimeout(function () { s.onload = s.onerror = null; try { s.remove(); } catch (_) {} rej(new Error('timeout')); }, 7000);
    s.onload = function () { clearTimeout(to); res(); };
    s.onerror = function () { clearTimeout(to); try { s.remove(); } catch (_) {} rej(new Error('load failed')); };
    (doc.head || doc.documentElement).appendChild(s);
  });
}
function ensureXLSX() {
  if (window.XLSX && window.XLSX.utils) return Promise.resolve(window.XLSX);
  if (xlsxPromise) return xlsxPromise;
  var candidates = [
    joinUrl(SCRIPT_BASE, 'xlsx.full.min.js'),
    joinUrl(SCRIPT_BASE, 'assets/xlsx.full.min.js'),
    'assets/xlsx.full.min.js',
    '../assets/xlsx.full.min.js',
    '../../assets/xlsx.full.min.js',
    '/assets/xlsx.full.min.js',
    'xlsx.full.min.js',
    'https://cdn.sheetjs.com/xlsx-0.20.3/package/dist/xlsx.full.min.js',
    'https://cdn.jsdelivr.net/npm/xlsx@0.20.3/dist/xlsx.full.min.js'
  ];
  xlsxPromise = new Promise(function (resolve) {
    var i = 0;
    function next() {
      if (window.XLSX && window.XLSX.utils) { resolve(window.XLSX); return; }
      if (i >= candidates.length) { resolve(null); return; }
      loadScript(candidates[i++]).then(next, next);
    }
    next();
  });
  return xlsxPromise;
}
function xlsFallback(aoa, base) {
  var tsv = aoa.map(function (r) {
    return r.map(function (v) { return String(v == null ? '' : v).replace(/\t/g, ' ').replace(/\r?\n/g, ' '); }).join('\t');
  }).join('\r\n');
  var ok = downloadBlob(new Blob(['\uFEFF', tsv], { type: 'application/vnd.ms-excel' }), base + '.xls');
  toast(ok ? 'SheetJS unavailable — downloaded as .xls (fallback)' : 'Excel export failed', 'warn');
}
function exportTableXLSX(btn) {
  var table = getTableFromBtn(btn);
  if (!table) { toast('Table not found', 'warn'); return; }
  var aoa = tableAOA(table);
  if (!aoa.length) { toast('Table is empty', 'warn'); return; }
  var title = tableTitle(table);
  var base = sanitizeFileName(title);
  btn.disabled = true; btn.setAttribute('aria-busy', 'true');
  ensureXLSX().then(function (X) {
    if (X && X.utils) {
      try {
        var wb = X.utils.book_new();
        var ws = X.utils.aoa_to_sheet(aoa);
        var sheet = (title.replace(/[\/\\?*[\]:]/g, '').trim().slice(0, 31)) || 'Sheet1';
        X.utils.book_append_sheet(wb, ws, sheet);
        if (typeof X.writeFile === 'function') {
          X.writeFile(wb, base + '.xlsx');
        } else {
          var out = X.write(wb, { bookType: 'xlsx', type: 'array' });
          downloadBlob(new Blob([out], { type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' }), base + '.xlsx');
        }
        toast('Excel file downloaded: ' + base + '.xlsx', 'success');
        return;
      } catch (err) { /* fall through */ }
    }
    xlsFallback(aoa, base);
  }).catch(function () {
    try { xlsFallback(aoa, base); } catch (e) { toast('Excel export failed', 'warn'); }
  }).then(function () {
    btn.disabled = false; btn.removeAttribute('aria-busy');
  });
}
function bodyRowCount(table) {
  var tb = table.tBodies && table.tBodies[0];
  return tb ? tb.rows.length : 0;
}
function buildTableToolbars() {
  var shells = doc.querySelectorAll('.table-shell');
  Array.prototype.forEach.call(shells, function (shell) {
    if (shell.querySelector('.table-toolbar')) return;
    var table = shell.querySelector('table');
    if (!table) return;
    var bar = doc.createElement('div');
    bar.className = 'table-toolbar';
    var meta = doc.createElement('div');
    meta.className = 'table-toolbar-meta';
    var label = doc.createElement('span');
    label.className = 'table-toolbar-label';
    label.setAttribute('data-decor', '');
    label.setAttribute('aria-hidden', 'true');
    label.textContent = tableCaption(table);
    var count = doc.createElement('span');
    count.className = 'row-count';
    count.setAttribute('data-decor', '');
    count.textContent = bodyRowCount(table) + ' rows';
    meta.appendChild(label); meta.appendChild(count);
    var actions = doc.createElement('div');
    actions.className = 'table-toolbar-actions';
    var copyBtn = doc.createElement('button');
    copyBtn.type = 'button';
    copyBtn.className = 'tbl-copy-btn';
    copyBtn.title = 'Copy table as text (TSV)';
    copyBtn.innerHTML = '<svg class="icon" aria-hidden="true"><use href="#i-copy"/></svg><span>Copy</span>';
    var xlsxBtn = doc.createElement('button');
    xlsxBtn.type = 'button';
    xlsxBtn.className = 'tbl-xlsx-btn';
    xlsxBtn.title = 'Download table as Excel (.xlsx)';
    xlsxBtn.innerHTML = '<svg class="icon" aria-hidden="true"><use href="#i-dl"/></svg><span>Excel</span>';
    actions.appendChild(copyBtn);
    actions.appendChild(xlsxBtn);
    bar.appendChild(meta);
    bar.appendChild(actions);
    shell.insertBefore(bar, shell.firstChild);
  });
}
doc.addEventListener('click', function (e) {
  var t = e.target;
  if (!t || !t.closest) return;
  var c = t.closest('.tbl-copy-btn');
  if (c) { copyTable(c); return; }
  var x = t.closest('.tbl-xlsx-btn');
  if (x && !x.disabled) exportTableXLSX(x);
});

/* ================================================================
   COLUMN SORTING (learned from reference, hardened for this project)
   - Stable per-row UIDs + original-order snapshot of element refs.
   - Reorder by appending existing nodes: IDs, origHtml snapshots,
     sticky columns, nth-child striping and MathJax output survive.
   - Three-state cycle per column: original -> asc -> desc -> original.
   - After reorder, the active search pass is re-run (no scroll) so
     filtering, highlights, marks, counts and TOC badges stay correct.
   ================================================================ */
var sortTables = [], sortStates = [], originalOrders = [], tvUidCounter = 1;

function parseNumericText(t) {
  var s = String(t == null ? '' : t).replace(/\u00A0/g, ' ').trim();
  if (!s) return NaN;
  s = s.replace(/^rp\s*/i, '').replace(/%$/, '').trim();
  if (/^-?\d{1,3}(\.\d{3})+(,\d+)?$/.test(s)) s = s.replace(/\./g, '').replace(',', '.');
  else if (/^-?\d+,\d+$/.test(s)) s = s.replace(',', '.');
  else s = s.replace(/,/g, '');
  return /^-?\d+(\.\d+)?$/.test(s) ? parseFloat(s) : NaN;
}
function compareText(a, b) {
  try { return a.localeCompare(b, undefined, { numeric: true, sensitivity: 'base' }); }
  catch (e) { return a.localeCompare(b); }
}
function initTableSorting() {
  sortTables = Array.prototype.slice.call(doc.querySelectorAll('.table-shell .doc-table'));
  sortTables.forEach(function (table, tIdx) {
    var tbody = table.tBodies && table.tBodies[0];
    var rows = tbody ? Array.prototype.slice.call(tbody.rows) : [];
    rows.forEach(function (r) {
      if (!r.dataset.tvUid) r.dataset.tvUid = 'tvuid-' + (tvUidCounter++);
    });
    originalOrders[tIdx] = rows;
    sortStates[tIdx] = [];
    var head = table.tHead && table.tHead.rows[0];
    if (!head) return;
    Array.prototype.forEach.call(head.cells, function (th, cIdx) {
      if (th.querySelector('.tv-sort-btn')) return;
      th.classList.add('tv-sortable');
      th.setAttribute('aria-sort', 'none');
      var btn = doc.createElement('button');
      btn.type = 'button';
      btn.className = 'tv-sort-btn';
      btn.setAttribute('data-col', String(cIdx));
      btn.innerHTML = '<svg class="icon" viewBox="0 0 24 24" aria-hidden="true">' +
        '<path class="s-up" d="M7 14l5-5 5 5"/><path class="s-dn" d="M7 10l5 5 5-5"/></svg>';
      th.appendChild(btn);
    });
    updateSortUI(tIdx);
  });
}
function updateSortUI(tIdx) {
  var table = sortTables[tIdx];
  if (!table || !table.tHead || !table.tHead.rows[0]) return;
  var states = sortStates[tIdx] || [];
  Array.prototype.forEach.call(table.tHead.rows[0].cells, function (th, cIdx) {
    var btn = th.querySelector('.tv-sort-btn');
    if (!btn) return;
    var state = states[cIdx] || 0;
    btn.classList.toggle('is-asc', state === 1);
    btn.classList.toggle('is-desc', state === 2);
    th.setAttribute('aria-sort', state === 1 ? 'ascending' : (state === 2 ? 'descending' : 'none'));
    var name = (th.textContent || '').replace(/\s+/g, ' ').trim();
    var action = state === 0 ? 'sort ascending' : (state === 1 ? 'sort descending' : 'restore original order');
    btn.title = name + ' — ' + action;
    btn.setAttribute('aria-label', 'Sort by ' + name + ': ' + action);
  });
}
function refreshTableCounts() {
  Array.prototype.forEach.call(doc.querySelectorAll('.table-shell'), function (shell) {
    var table = shell.querySelector('table');
    if (!table) return;
    var tb = table.tBodies && table.tBodies[0];
    if (!tb) return;
    var total = tb.rows.length, visible = 0;
    Array.prototype.forEach.call(tb.rows, function (r) { if (r.style.display !== 'none') visible++; });
    updateRowCount(shell, visible, total, visible !== total);
  });
}
function sortTableByColumn(tIdx, cIdx) {
  try {
    var table = sortTables[tIdx];
    if (!table) return;
    var tbody = table.tBodies && table.tBodies[0];
    if (!tbody || cIdx < 0) return;
    var states = sortStates[tIdx] || (sortStates[tIdx] = []);
    var state = states[cIdx] || 0;
    var rows = Array.prototype.slice.call(tbody.rows);
    function cellText(r) {
      var c = r.cells[cIdx];
      return c ? (c.textContent || '').replace(/\s+/g, ' ').trim() : '';
    }
    if (state === 0 || state === 1) {
      var dir = state === 0 ? 1 : -1;
      rows.sort(function (a, b) {
        var A = cellText(a), B = cellText(b);
        var nA = parseNumericText(A), nB = parseNumericText(B);
        if (!isNaN(nA) && !isNaN(nB)) return (nA - nB) * dir;
        if (!isNaN(nA)) return -1 * dir;
        if (!isNaN(nB)) return 1 * dir;
        return compareText(A, B) * dir;
      });
      states[cIdx] = state + 1;
    } else {
      var order = originalOrders[tIdx] || [];
      var arranged = order.filter(function (r) { return r.parentNode === tbody; });
      rows.forEach(function (r) { if (arranged.indexOf(r) === -1) arranged.push(r); });
      rows = arranged;
      states[cIdx] = 0;
    }
    for (var i = 0; i < states.length; i++) if (i !== cIdx) states[i] = 0;
    /* Move existing nodes in place — never clone, never clear innerHTML. */
    rows.forEach(function (r) { try { tbody.appendChild(r); } catch (e) {} });
    updateSortUI(tIdx);
    if (searchBox) performSearch({ noScroll: true }); else refreshTableCounts();
    requestTick();
  } catch (e) { /* silent */ }
}
doc.addEventListener('click', function (e) {
  var btn = e.target && e.target.closest ? e.target.closest('.tv-sort-btn') : null;
  if (!btn) return;
  var th = btn.closest('th'), table = btn.closest('table');
  if (!th || !table) return;
  var tIdx = sortTables.indexOf(table);
  if (tIdx === -1) return;
  sortTableByColumn(tIdx, th.cellIndex);
  try { btn.focus({ preventScroll: true }); } catch (err) {}
});

/* ================================================================
   DOCUMENT-WIDE SEARCH (preserved from previous revision)
   Scope: every readable block in #mainContent plus table-row filtering.
   Matches are navigable (Enter / Shift+Enter, arrows, buttons) and
   counted per section in the TOC. Honors window.tvConfig.
   ================================================================ */
function normalizeForSearchLocal(s) {
  try {
    return (s || '').toLowerCase().normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .replace(/[^\p{L}\p{N}\s]/gu, '')
      .replace(/\s+/g, ' ').trim();
  } catch (e) {
    return (s || '').toLowerCase().normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .replace(/[^\w\s]/g, '')
      .replace(/\s+/g, ' ').trim();
  }
}
function debounce(fn, wait) {
  var t;
  return function () {
    var args = arguments, self = this;
    var ms = typeof wait === 'function' ? wait() : wait;
    clearTimeout(t);
    t = setTimeout(function () { try { fn.apply(self, args); } catch (e) {} }, ms);
  };
}

var SEARCH_SKIP = 'script,style,noscript,textarea,pre,code,button,svg,nav,mjx-container,[data-decor],[data-no-math],.sec-anchor,.skip-link,.table-toolbar,.hero-actions,.hero-quicklinks,.search-nav';
var PROSE_SELECTOR = 'h1,h2,h3,h4,p,li,.eyebrow,.chat-label,.bubble,.ref-title,.table-note,.principle,.callout,.chat-row,.ref-card,.closing-panel';
var proseUnits = [];
var tableCells = [];
var searchState = { norm: '', lastRunRaw: '', marks: [], active: -1, activeMark: null };
var searchNav = null, navPrev = null, navNext = null;

function collectProseUnits() {
  var main = doc.getElementById('mainContent');
  if (!main) return [];
  var picked = Array.prototype.slice.call(main.querySelectorAll(PROSE_SELECTOR)).filter(function (el) {
    if (el.closest('table')) return false;
    if (el.parentElement && el.parentElement.closest(SEARCH_SKIP)) return false;
    return true;
  });
  picked.forEach(function (el) { el.__isUnit = true; });
  var units = picked.filter(function (el) {
    var p = el.parentElement;
    while (p && p !== main) { if (p.__isUnit) return false; p = p.parentElement; }
    return true;
  });
  units.forEach(function (el) { el.classList.add('search-unit'); });
  return units;
}
function ensureSnapshot(el) {
  if (el && !(el.dataset && el.dataset.origHtml)) el.dataset.origHtml = el.innerHTML;
}
function clearHighlights(el) {
  if (!el) return;
  if (el.dataset && el.dataset.origHtml) { el.innerHTML = el.dataset.origHtml; return; }
  var marks = Array.prototype.slice.call(el.querySelectorAll('mark'));
  marks.forEach(function (m) {
    var tn = doc.createTextNode(m.textContent);
    if (m.parentNode) m.parentNode.replaceChild(tn, m);
  });
}
function buildNormalizedMap(el) {
  var nodes = [];
  var walker = doc.createTreeWalker(el, NodeFilter.SHOW_TEXT, {
    acceptNode: function (n) {
      var p = n.parentElement;
      if (!p) return NodeFilter.FILTER_REJECT;
      if (p.closest(SEARCH_SKIP)) return NodeFilter.FILTER_REJECT;
      if (!n.nodeValue || n.nodeValue.trim() === '') return NodeFilter.FILTER_REJECT;
      return NodeFilter.FILTER_ACCEPT;
    }
  }, false);
  while (walker.nextNode()) nodes.push(walker.currentNode);
  var normStr = '', map = [];
  for (var ni = 0; ni < nodes.length; ni++) {
    var raw = nodes[ni].nodeValue;
    for (var i = 0; i < raw.length;) {
      var cp = raw.codePointAt(i);
      var ch = String.fromCodePoint(cp);
      var charLen = cp > 0xFFFF ? 2 : 1;
      var decomposed = ch.normalize('NFD').replace(/[\u0300-\u036f]/g, '');
      var filtered;
      try { filtered = decomposed.replace(/[^\p{L}\p{N}\s]/gu, ''); }
      catch (e) { filtered = decomposed.replace(/[^\w\s]/g, ''); }
      for (var k = 0; k < filtered.length; k++) {
        normStr += filtered[k];
        map.push({ nodeIndex: ni, offsetInNode: i });
      }
      i += charLen;
    }
  }
  return { normStr: normStr, map: map, nodes: nodes };
}
function highlightMatchesIn(el, needle) {
  if (!el || !needle) return 0;
  var built;
  try { built = buildNormalizedMap(el); } catch (e) { return 0; }
  var hay = built.normStr.toLowerCase();
  if (!hay) return 0;
  var map = built.map, nodes = built.nodes, n = needle.toLowerCase();
  var hits = [], pos = 0;
  while (true) {
    var idx = hay.indexOf(n, pos);
    if (idx === -1) break;
    hits.push(idx);
    pos = idx + n.length;
  }
  for (var k = hits.length - 1; k >= 0; k--) {
    var sMap = map[hits[k]], eMap = map[hits[k] + n.length - 1];
    if (!sMap || !eMap) continue;
    try {
      var sNode = nodes[sMap.nodeIndex], eNode = nodes[eMap.nodeIndex];
      var sOff = Math.max(0, Math.min(sMap.offsetInNode, sNode.nodeValue.length));
      var eOff = Math.max(0, Math.min(eMap.offsetInNode, eNode.nodeValue.length));
      var cp = eNode.nodeValue.codePointAt(eOff);
      eOff = Math.min(eOff + (cp > 0xFFFF ? 2 : 1), eNode.nodeValue.length);
      if (sNode === eNode && sOff >= eOff) continue;
      var r = doc.createRange();
      r.setStart(sNode, sOff);
      r.setEnd(eNode, eOff);
      var mark = doc.createElement('mark');
      mark.className = 'search-hit';
      mark.appendChild(r.extractContents());
      r.insertNode(mark);
    } catch (err) { continue; }
  }
  return hits.length;
}
function updateRowCount(shell, visible, total, filtered) {
  var rc = shell && shell.querySelector('.row-count');
  if (!rc) return;
  rc.textContent = filtered ? ('Showing ' + visible + ' of ' + total) : (total + ' rows');
}
function syncSearchAffordances() {
  if (!searchBox) return;
  var raw = searchBox.value || '';
  if (searchWrap) searchWrap.classList.toggle('typing', !!raw);
  if (searchClear) searchClear.hidden = !raw;
}
function updateSearchUI() {
  var norm = searchState.norm, total = searchState.marks.length;
  if (searchCount) {
    if (!norm) { searchCount.hidden = true; }
    else {
      searchCount.hidden = false;
      searchCount.textContent = total === 0 ? 'No results'
        : (searchState.active >= 0 ? ((searchState.active + 1) + ' / ' + total)
        : (total + (total === 1 ? ' match' : ' matches')));
    }
  }
  if (searchWrap) searchWrap.classList.toggle('has-docnav', !!norm);
  if (searchNav) searchNav.hidden = !norm;
  if (navPrev) navPrev.disabled = total === 0;
  if (navNext) navNext.disabled = total === 0;
}
function updateTocBadges() {
  var counts = {};
  searchState.marks.forEach(function (m) {
    var sec = m.closest('.doc-section');
    if (sec && sec.id) counts[sec.id] = (counts[sec.id] || 0) + 1;
  });
  links.forEach(function (a) {
    var id = a.getAttribute('href').slice(1);
    var badge = a.querySelector('.toc-badge');
    var c = counts[id] || 0;
    if (c > 0) {
      if (!badge) {
        badge = doc.createElement('span');
        badge.className = 'toc-badge';
        badge.setAttribute('data-decor', '');
        badge.setAttribute('aria-hidden', 'true');
        a.appendChild(badge);
      }
      badge.textContent = c > 99 ? '99+' : String(c);
    } else if (badge) badge.remove();
  });
}
function setActiveMatch(i, scroll) {
  if (searchState.activeMark) searchState.activeMark.classList.remove('is-active');
  var marks = searchState.marks;
  if (i < 0 || !marks.length) {
    searchState.active = -1; searchState.activeMark = null;
    updateSearchUI();
    return;
  }
  i = ((i % marks.length) + marks.length) % marks.length;
  var m = marks[i];
  searchState.active = i; searchState.activeMark = m;
  m.classList.add('is-active');
  if (scroll) {
    var r = m.getBoundingClientRect();
    var offset = headerH + Math.max(48, (window.innerHeight - headerH) * 0.32);
    scrollToY(pageY() + r.top - offset, true);
  }
  updateSearchUI();
}
function stepMatch(d) {
  if (!searchState.marks.length) return;
  var next = searchState.active < 0 ? (d > 0 ? 0 : searchState.marks.length - 1) : searchState.active + d;
  setActiveMatch(next, true);
}
function performSearch(opts) {
  if (!searchBox) return;
  opts = opts || {};
  var raw = searchBox.value || '';
  var norm = normalizeForSearchLocal(raw);
  var main = doc.getElementById('mainContent');
  searchState.lastRunRaw = raw;

  proseUnits.forEach(function (u) { clearHighlights(u); u.classList.remove('has-hit'); });
  if (norm) {
    proseUnits.forEach(function (u) {
      if (u.__norm === undefined) u.__norm = normalizeForSearchLocal(u.textContent || '');
      if (u.__norm.indexOf(norm) !== -1) {
        ensureSnapshot(u);
        highlightMatchesIn(u, norm);
        if (u.querySelector('mark.search-hit')) u.classList.add('has-hit');
      }
    });
  }

  var shells = doc.querySelectorAll('.table-shell');
  Array.prototype.forEach.call(shells, function (shell) {
    var table = shell.querySelector('table');
    if (!table) return;
    var tbody = table.tBodies && table.tBodies[0];
    if (!tbody) return;
    var total = tbody.rows.length, visible = 0;
    Array.prototype.forEach.call(tbody.rows, function (row) {
      var cells = Array.prototype.slice.call(row.cells);
      cells.forEach(clearHighlights);
      var rowMatches = false;
      if (norm) {
        for (var i = 0; i < cells.length; i++) {
          if (normalizeForSearchLocal(cells[i].textContent || '').indexOf(norm) !== -1) { rowMatches = true; break; }
        }
      }
      row.style.display = (!norm || rowMatches) ? '' : 'none';
      if (!norm || rowMatches) visible++;
      if (norm && rowMatches) {
        cells.forEach(function (c) { ensureSnapshot(c); highlightMatchesIn(c, norm); });
      }
    });
    updateRowCount(shell, visible, total, !!norm);
  });

  searchState.norm = norm;
  searchState.marks = main ? Array.prototype.slice.call(main.querySelectorAll('mark.search-hit')) : [];
  if (main) main.classList.toggle('doc-searching', !!norm);
  applyHighlightMode();
  updateTocBadges();
  if (norm && searchState.marks.length) setActiveMatch(0, !opts.noScroll);
  else setActiveMatch(-1, false);
  syncSearchAffordances();
  requestTick();
}
function invalidateSearchSnapshots() {
  proseUnits.forEach(function (u) { delete u.dataset.origHtml; delete u.__norm; });
  tableCells.forEach(function (c) { delete c.dataset.origHtml; });
}
function onMathTypeset() {
  var hadQuery = searchBox && searchBox.value;
  if (hadQuery) {
    proseUnits.forEach(clearHighlights);
    tableCells.forEach(clearHighlights);
  }
  invalidateSearchSnapshots();
  if (hadQuery) performSearch({ noScroll: true });
}
function injectRuntimeStyles() {
  if (doc.getElementById('docSearchStyles')) return;
  var s = doc.createElement('style');
  s.id = 'docSearchStyles';
  s.textContent = [
    'mark.search-hit{background:#FDE68A;color:#1F2937;padding:0 2px;border-radius:3px}',
    'mark.search-hit.is-active{background:linear-gradient(135deg,var(--acc-blue-2),var(--acc-cyan));color:#fff;box-shadow:0 0 0 3px var(--focus-ring);animation:hitPop .35s var(--ease)}',
    '@keyframes hitPop{0%{transform:scale(1)}40%{transform:scale(1.12)}100%{transform:scale(1)}}',
    '#mainContent.doc-searching .search-unit{transition:opacity .25s var(--ease)}',
    '#mainContent.doc-searching .search-unit:not(.has-hit){opacity:.42}',
    '#mainContent.no-highlight mark.search-hit:not(.is-active){background:transparent;color:inherit;padding:0;box-shadow:none}',
    '.search-nav{position:absolute;right:34px;top:50%;transform:translateY(-50%);display:flex;gap:2px;align-items:center}',
    '.search-nav button{width:24px;height:24px;min-height:0;padding:0;border-radius:6px;border:1px solid var(--chip-line);background:var(--chip-bg);color:var(--muted)}',
    '.search-nav button:hover:not([disabled]){background:var(--focus-bg);color:var(--ink);transform:none;box-shadow:none}',
    '.search-nav button[disabled]{opacity:.4;cursor:default;transform:none;box-shadow:none}',
    '.search-nav .icon{width:12px;height:12px;margin:auto}',
    '.tv-search-wrap.has-docnav .search-count{right:92px}',
    '.tv-search-wrap.has-docnav #searchBox{padding-right:158px}',
    '.toc-badge{font:600 10px/1 var(--font-mono);background:var(--wash-amber);color:var(--acc-amber);border:1px solid var(--warn-line);padding:2px 5px;border-radius:999px;margin-left:2px}',
    '.toc-link.toc-active .toc-badge{background:rgba(255,255,255,.2);color:#fff;border-color:transparent}',
    /* sorting UI */
    '.doc-table thead th.tv-sortable{padding-right:36px}',
    '@media (max-width:899.98px){.doc-table thead th.tv-sortable{position:relative}}',
    '.tv-sort-btn{position:absolute;right:6px;top:50%;transform:translateY(-50%);width:22px;height:22px;min-height:0;padding:0;border-radius:6px;border:1px solid var(--chip-line);background:var(--chip-bg);color:var(--muted);opacity:0;transition:opacity .15s ease,background .15s ease,color .15s ease,border-color .15s ease}',
    '.doc-table thead th:hover .tv-sort-btn,.tv-sort-btn:focus-visible,.tv-sort-btn.is-asc,.tv-sort-btn.is-desc{opacity:1}',
    '@media (hover:none){.tv-sort-btn{opacity:.55}}',
    '.tv-sort-btn:hover{background:var(--focus-bg);color:var(--ink);transform:translateY(-50%);box-shadow:none}',
    '.tv-sort-btn:active{transform:translateY(-50%) scale(.97)}',
    '.tv-sort-btn.is-asc,.tv-sort-btn.is-desc{color:var(--acc-blue-2);border-color:var(--acc-blue-3)}',
    '.tv-sort-btn .icon{width:12px;height:12px;margin:auto}',
    '.tv-sort-btn .s-up,.tv-sort-btn .s-dn{opacity:.5;transition:opacity .15s ease}',
    '.tv-sort-btn.is-asc .s-up{opacity:1}.tv-sort-btn.is-asc .s-dn{opacity:.15}',
    '.tv-sort-btn.is-desc .s-dn{opacity:1}.tv-sort-btn.is-desc .s-up{opacity:.15}',
    '@media (max-width:760px){.tv-search-wrap.has-docnav #searchBox{padding-right:146px}.tv-search-wrap.has-docnav .search-count{right:88px;font-size:10px}}',
    '@media (prefers-reduced-motion:reduce){mark.search-hit.is-active{animation:none}}',
    '@media print{.search-nav,.tv-sort-btn{display:none!important}.doc-table thead th.tv-sortable{padding-right:14px!important}#mainContent.doc-searching .search-unit:not(.has-hit){opacity:1!important}mark.search-hit{background:transparent!important;color:inherit!important;box-shadow:none!important}}'
  ].join('\n');
  (doc.head || doc.documentElement).appendChild(s);
}
function buildSearchNav() {
  if (!searchWrap || searchNav) return;
  searchNav = doc.createElement('div');
  searchNav.className = 'search-nav';
  searchNav.hidden = true;
  searchNav.setAttribute('role', 'group');
  searchNav.setAttribute('aria-label', 'Match navigation');
  function chev(up) {
    return '<svg class="icon" viewBox="0 0 24 24" aria-hidden="true"><polyline points="' + (up ? '6 14 12 8 18 14' : '6 10 12 16 18 10') + '"/></svg>';
  }
  navPrev = doc.createElement('button');
  navPrev.type = 'button';
  navPrev.title = 'Previous match (Shift+Enter)';
  navPrev.setAttribute('aria-label', 'Previous match');
  navPrev.innerHTML = chev(true);
  navNext = doc.createElement('button');
  navNext.type = 'button';
  navNext.title = 'Next match (Enter)';
  navNext.setAttribute('aria-label', 'Next match');
  navNext.innerHTML = chev(false);
  navPrev.addEventListener('click', function () { stepMatch(-1); });
  navNext.addEventListener('click', function () { stepMatch(1); });
  searchNav.appendChild(navPrev);
  searchNav.appendChild(navNext);
  searchWrap.appendChild(searchNav);
  if (searchCount) searchCount.setAttribute('aria-live', 'polite');
}
if (searchBox) {
  var debSearch = debounce(function () { performSearch(); }, function () {
    return (window.tvConfig && typeof window.tvConfig.debounceMs === 'number') ? window.tvConfig.debounceMs : 150;
  });
  searchBox.addEventListener('input', function () { syncSearchAffordances(); debSearch(); });
  searchBox.addEventListener('focus', syncSearchAffordances);
  searchBox.addEventListener('blur', syncSearchAffordances);
  searchBox.addEventListener('keydown', function (e) {
    if (e.key === 'ArrowDown' && searchState.marks.length) { e.preventDefault(); stepMatch(1); }
    else if (e.key === 'ArrowUp' && searchState.marks.length) { e.preventDefault(); stepMatch(-1); }
  });
  searchBox.addEventListener('keyup', function (e) {
    if (e.key === 'Enter') {
      e.preventDefault();
      if ((searchBox.value || '') !== searchState.lastRunRaw) {
        performSearch();
        if (e.shiftKey) stepMatch(-1);
      } else {
        stepMatch(e.shiftKey ? -1 : 1);
      }
    }
    if (e.key === 'Escape') {
      if (searchBox.value) { searchBox.value = ''; performSearch(); }
      else searchBox.blur();
    }
  });
}
if (searchClear) searchClear.addEventListener('click', function () {
  if (!searchBox) return;
  searchBox.value = '';
  performSearch();
  searchBox.focus();
});
/* "/" focuses search; Escape clears or goes top */
doc.addEventListener('keydown', function (e) {
  try {
    var active = doc.activeElement;
    var tag = active && (active.tagName || '').toLowerCase();
    if (e.key === '/' && !e.ctrlKey && !e.metaKey && !e.altKey) {
      if (tag === 'input' || tag === 'textarea' || (active && active.isContentEditable)) return;
      e.preventDefault();
      if (searchBox) { searchBox.focus(); searchBox.select(); }
      return;
    }
    if (e.key === 'Escape' && active !== searchBox) {
      if (searchBox && searchBox.value) { searchBox.value = ''; performSearch(); return; }
      scrollToY(0, true);
    }
  } catch (err) {}
});

/* ---------- structured plain-text export ---------- */
function collectDocumentText() {
  var parts = [];
  var SKIP = 'button,svg,nav,.hero-actions,.hero-quicklinks,.sec-anchor,[data-decor],.skip-link,.table-toolbar';
  function walk(node) {
    var kids = node.children || [];
    for (var i = 0; i < kids.length; i++) {
      var el = kids[i];
      if (el.matches && el.matches(SKIP)) continue;
      var tag = el.tagName.toLowerCase();
      if (tag === 'h1' || tag === 'h2' || tag === 'h3' || tag === 'h4') parts.push(el.textContent.replace(/\s+/g, ' ').trim());
      else if (tag === 'p') parts.push(el.textContent.replace(/\s+/g, ' ').trim());
      else if (tag === 'ul' || tag === 'ol') {
        var lines = [], n = 1, lis = el.children;
        for (var j = 0; j < lis.length; j++) if (lis[j].tagName === 'LI')
          lines.push((tag === 'ol' ? (n++) + '. ' : '• ') + lis[j].textContent.replace(/\s+/g, ' ').trim());
        if (lines.length) parts.push(lines.join('\n'));
      }
      else if (tag === 'table') {
        var rows = [];
        for (var r = 0; r < el.rows.length; r++) {
          var cells = [];
          for (var c = 0; c < el.rows[r].cells.length; c++) cells.push(el.rows[r].cells[c].textContent.replace(/\s+/g, ' ').trim());
          rows.push(cells.join('\t'));
        }
        if (rows.length) parts.push(rows.join('\n'));
      }
      else if (tag === 'blockquote') parts.push(el.textContent.replace(/\s+/g, ' ').trim());
      else if (el.classList && el.classList.contains('chat-row')) {
        var l = el.querySelector('.chat-label'), b = el.querySelector('.bubble');
        parts.push((l ? l.textContent.trim() + ' ' : '') + (b ? b.textContent.replace(/\s+/g, ' ').trim() : ''));
      }
      else if (tag === 'figure' || tag === 'section' || tag === 'div' || tag === 'aside' || tag === 'header' || tag === 'main') walk(el);
      else { var t = el.textContent.replace(/\s+/g, ' ').trim(); if (t) parts.push(t); }
    }
  }
  var main = doc.getElementById('mainContent');
  if (main) walk(main);
  return parts.filter(Boolean).join('\n\n');
}

/* ---------- hero actions ---------- */
var printBtn = doc.getElementById('printBtn');
if (printBtn) printBtn.addEventListener('click', function () {
  try { window.print(); } catch (e) { toast('Print is not available in this environment', 'warn'); }
});
var copyBtn = doc.getElementById('copyTextBtn');
if (copyBtn) copyBtn.addEventListener('click', function () {
  var text = collectDocumentText();
  if (!text) { toast('No text to copy', 'warn'); return; }
  copyText(text).then(function () { toast('Document text copied', 'success'); },
    function () { showCopyModal(text, 'Copy document text'); });
});

/* ---------- per-section anchor copy ---------- */
doc.addEventListener('click', function (e) {
  var btn = e.target && e.target.closest ? e.target.closest('.sec-anchor') : null;
  if (!btn) return;
  var id = btn.getAttribute('data-anchor');
  var url = location.href.split('#')[0] + '#' + id;
  copyText(url).then(function () { toast('Section link copied', 'success'); },
    function () { showCopyModal(url, 'Section link'); });
});

/* ---------- back to top ---------- */
if (backToTop) backToTop.addEventListener('click', function () { scrollToY(0, true); });

/* ---------- scroll reveal ---------- */
try {
  if ('IntersectionObserver' in window && !reduceMotion) {
    var sections = doc.querySelectorAll('.doc-section');
    sections.forEach(function (s) { s.classList.add('rv'); });
    var io = new IntersectionObserver(function (entries) {
      entries.forEach(function (en) {
        if (en.isIntersecting) { en.target.classList.add('rv-in'); io.unobserve(en.target); }
      });
    }, { threshold: 0.06, rootMargin: '0px 0px -30px 0px' });
    sections.forEach(function (s) { io.observe(s); });
  }
} catch (e) {}

/* ---------- LaTeX / MathJax rendering ---------- */
function loadMathJax() {
  if (window.MathJax && window.MathJax.typesetPromise) return Promise.resolve(window.MathJax);
  if (window.__chatMathJaxPromise) return window.__chatMathJaxPromise;
  window.MathJax = window.MathJax || {};
  window.MathJax.tex = Object.assign({
    inlineMath: [['\\(', '\\)'], ['$', '$']],
    displayMath: [['\\[', '\\]'], ['$$', '$$']],
    processEscapes: true,
    packages: { '[+]': ['ams'] }
  }, window.MathJax.tex || {});
  window.MathJax.options = Object.assign({
    skipHtmlTags: ['script', 'noscript', 'style', 'textarea', 'pre', 'code']
  }, window.MathJax.options || {});
  window.MathJax.startup = Object.assign({ typeset: false }, window.MathJax.startup || {});
  window.__chatMathJaxPromise = new Promise(function (resolve, reject) {
    var sources = [
      'https://cdn.jsdelivr.net/npm/mathjax@3/es5/tex-chtml.js',
      'https://cdnjs.cloudflare.com/ajax/libs/mathjax/3.2.2/es5/tex-chtml.js'
    ];
    var index = 0;
    function tryNext() {
      if (window.MathJax && window.MathJax.typesetPromise) { resolve(window.MathJax); return; }
      if (index >= sources.length) { reject(new Error('MathJax could not be loaded from the available CDNs')); return; }
      var script = doc.createElement('script');
      script.src = sources[index++]; script.async = true;
      script.onload = function () {
        var mj = window.MathJax;
        if (mj && mj.startup && mj.startup.promise) mj.startup.promise.then(function () { resolve(mj); }, reject);
        else if (mj && mj.typesetPromise) resolve(mj);
        else tryNext();
      };
      script.onerror = function () { script.remove(); tryNext(); };
      (doc.head || doc.documentElement).appendChild(script);
    }
    tryNext();
  });
  return window.__chatMathJaxPromise;
}
var RAW_MATH_TEST = /\((?:BC|T|V)_(?:i|\{\\text\{(?:shared|total)\}\})\)/;
var RAW_MATH_RX = /\(((?:BC|T|V)_(?:i|\{\\text\{(?:shared|total)\}\}))\)/g;
function prepareRawMath(main) {
  if (!main || main.dataset.mathPrepared === 'true') return;
  var walker = doc.createTreeWalker(main, NodeFilter.SHOW_TEXT, {
    acceptNode: function (node) {
      var parent = node.parentElement;
      if (!parent) return NodeFilter.FILTER_REJECT;
      if (parent.closest('script,style,textarea,pre,code,button,svg,mjx-container,[data-no-math]'))
        return NodeFilter.FILTER_REJECT;
      return RAW_MATH_TEST.test(node.nodeValue) ? NodeFilter.FILTER_ACCEPT : NodeFilter.FILTER_REJECT;
    }
  });
  var nodes = [], current;
  while ((current = walker.nextNode())) nodes.push(current);
  nodes.forEach(function (node) {
    node.nodeValue = node.nodeValue.replace(RAW_MATH_RX, function (_, expression) {
      return '\\(' + expression + '\\)';
    });
  });
  main.dataset.mathPrepared = 'true';
}
function renderDocumentMath() {
  var main = doc.getElementById('mainContent') || doc.body;
  if (!main || main.dataset.mathTypeset === 'true' || main.dataset.mathTypeset === 'loading') return;
  prepareRawMath(main);
  main.dataset.mathTypeset = 'loading';
  loadMathJax().then(function (mj) {
    return mj.typesetPromise([main]).then(function () {
      main.dataset.mathTypeset = 'true';
      doc.documentElement.classList.add('math-rendered');
      try { onMathTypeset(); } catch (e) {}
    });
  }).catch(function (err) {
    main.dataset.mathTypeset = 'unavailable';
    doc.documentElement.classList.add('math-render-fallback');
    if (window.console && console.warn) console.warn('Mathematical notation remains in source form because MathJax did not load.', err);
  });
}

/* ---------- initial state ---------- */
function init() {
  syncHeader();
  buildTableToolbars();
  injectRuntimeStyles();
  buildSearchNav();
  proseUnits = collectProseUnits();
  tableCells = [];
  Array.prototype.forEach.call(doc.querySelectorAll('.doc-table tbody tr'), function (row) {
    Array.prototype.forEach.call(row.cells, function (c) {
      if (!c.dataset.origHtml) c.dataset.origHtml = c.innerHTML;
      tableCells.push(c);
    });
  });
  initTableSorting();
  applyHighlightMode();
  syncSearchAffordances();
  renderDocumentMath();
  var hash = location.hash ? location.hash.slice(1) : '';
  if (hash && hash !== 'top' && hash !== 'daftar-isi') {
    var t = doc.getElementById(hash);
    if (t) setTimeout(function () {
      scrollToY(t.getBoundingClientRect().top + pageY() - headerH - 5, false);
      requestTick();
    }, 80);
  }
  tick();
}
if (doc.readyState === 'loading') doc.addEventListener('DOMContentLoaded', init);
else init();
window.addEventListener('load', function () { syncHeader(); requestTick(); });

/* ---------- safe public API (compat with inline handlers / extras) ---------- */
window.searchTable = function () { performSearch(); };
window.tvSortTable = sortTableByColumn;
})();