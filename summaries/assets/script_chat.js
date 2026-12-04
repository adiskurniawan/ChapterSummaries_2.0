/* Extracted from Chat_0004.html.
 * Includes the pre-paint theme initializer followed by the benchmark interaction engine.
 */
/* Pre-paint theme (same storage key as assets/script.js toggleMode) */
(function(){try{var m=localStorage.getItem('uiMode');if(m==='dark')document.documentElement.setAttribute('data-theme','dark');else if(m==='light')document.documentElement.setAttribute('data-theme','light');}catch(e){}})();

/* TOC engine (reference behavior) + Theme + table search + per-table Copy/Excel.
   Interface strings are English; document content remains Indonesian.
   Table captions come from data-caption (unique phrases), not headings. */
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
    return String(name).trim().replace(/[\/\\:*?"<>|]/g, '').replace(/\s+/g, '_').slice(0, 120) || 'table';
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
        var sheet = (title.replace(/[\/\\?*\[\]:]/g, '').trim().slice(0, 31)) || 'Sheet1';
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

/* ---------- table search ---------- */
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
    clearTimeout(t);
    t = setTimeout(function () { try { fn.apply(self, args); } catch (e) {} }, wait);
  };
}
function clearHighlights(cell) {
  if (!cell) return;
  if (cell.dataset && cell.dataset.origHtml) { cell.innerHTML = cell.dataset.origHtml; return; }
  var marks = Array.prototype.slice.call(cell.querySelectorAll('mark'));
  marks.forEach(function (m) {
    var tn = doc.createTextNode(m.textContent);
    if (m.parentNode) m.parentNode.replaceChild(tn, m);
  });
}
function buildNormalizedMapForCell(cell) {
  var nodes = [];
  var walker = doc.createTreeWalker(cell, NodeFilter.SHOW_TEXT, null, false);
  while (walker.nextNode()) {
    var tn = walker.currentNode;
    if (!tn.nodeValue || tn.nodeValue.length === 0) continue;
    if (tn.nodeValue.trim() === '') continue;
    nodes.push(tn);
  }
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
      if (filtered.length > 0) {
        for (var k = 0; k < filtered.length; k++) {
          normStr += filtered[k];
          map.push({ nodeIndex: ni, offsetInNode: i });
        }
      }
      i += charLen;
    }
  }
  return { normStr: normStr, map: map, nodes: nodes };
}
function highlightMatches(cell, filterNorm) {
  if (!cell || !filterNorm) return;
  if (cell.dataset && cell.dataset.origHtml) cell.innerHTML = cell.dataset.origHtml;
  var built;
  try { built = buildNormalizedMapForCell(cell); } catch (e) { return; }
  var normStr = built.normStr.toLowerCase();
  if (!normStr) return;
  var map = built.map, nodes = built.nodes;
  var needle = filterNorm.toLowerCase();
  var matches = [], pos = 0;
  while (true) {
    var idx = normStr.indexOf(needle, pos);
    if (idx === -1) break;
    matches.push(idx);
    pos = idx + needle.length;
  }
  for (var mi = matches.length - 1; mi >= 0; mi--) {
    var startNorm = matches[mi];
    var endNormExclusive = startNorm + needle.length;
    var startMap = map[startNorm], endMap = map[endNormExclusive - 1];
    if (!startMap || !endMap) continue;
    var sNi = startMap.nodeIndex, eNi = endMap.nodeIndex;
    var sOff = Math.max(0, Math.min(startMap.offsetInNode, nodes[sNi].nodeValue.length));
    var eOff = Math.max(0, Math.min(endMap.offsetInNode, nodes[eNi].nodeValue.length));
    try {
      var endRaw = nodes[eNi].nodeValue;
      var cp2 = endRaw.codePointAt(eOff);
      eOff = Math.min(eOff + (cp2 > 0xFFFF ? 2 : 1), endRaw.length);
    } catch (e) { eOff = Math.min(eOff + 1, nodes[eNi].nodeValue.length); }
    try {
      if (sNi === eNi) {
        var tn = nodes[sNi];
        var rawLen = tn.nodeValue.length;
        var s = Math.max(0, Math.min(sOff, rawLen));
        var e2 = Math.max(0, Math.min(eOff, rawLen));
        if (s >= e2) continue;
        tn.splitText(e2);
        var middle = tn.splitText(s);
        var mark = doc.createElement('mark');
        mark.appendChild(doc.createTextNode(middle.data));
        middle.parentNode.replaceChild(mark, middle);
      } else {
        var startNode = nodes[sNi], endNode = nodes[eNi];
        var s2 = Math.max(0, Math.min(sOff, startNode.nodeValue.length));
        var e3 = Math.max(0, Math.min(eOff, endNode.nodeValue.length));
        endNode.splitText(e3);
        var middleStart = startNode.splitText(s2);
        var wrapNodes = [], cur = middleStart;
        while (cur) {
          wrapNodes.push(cur);
          if (cur === endNode) break;
          cur = cur.nextSibling;
          if (!cur) break;
        }
        if (!wrapNodes.length) continue;
        var parent = wrapNodes[0].parentNode;
        if (!parent) continue;
        var mark2 = doc.createElement('mark');
        parent.insertBefore(mark2, wrapNodes[0]);
        wrapNodes.forEach(function (n) { try { mark2.appendChild(n); } catch (e) {} });
      }
    } catch (e) { continue; }
  }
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
function searchTable() {
  if (!searchBox) return;
  var raw = searchBox.value || '';
  var norm = normalizeForSearchLocal(raw);
  var totalMatches = 0, firstMatch = null;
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
        cells.forEach(function (c) { highlightMatches(c, norm); });
        totalMatches++;
        if (!firstMatch) firstMatch = row;
      }
    });
    updateRowCount(shell, visible, total, !!norm);
  });
  if (searchCount) {
    if (norm) {
      searchCount.hidden = false;
      searchCount.textContent = totalMatches === 0 ? 'No results' : (totalMatches + (totalMatches === 1 ? ' result' : ' results'));
    } else searchCount.hidden = true;
  }
  syncSearchAffordances();
  if (norm && firstMatch) {
    var rect = firstMatch.getBoundingClientRect();
    scrollToY(pageY() + rect.top - headerH - 5, true);
  }
  requestTick();
}
if (searchBox) {
  var debSearch = debounce(searchTable, 150);
  searchBox.addEventListener('input', function () { syncSearchAffordances(); debSearch(); });
  searchBox.addEventListener('focus', syncSearchAffordances);
  searchBox.addEventListener('blur', syncSearchAffordances);
  searchBox.addEventListener('keyup', function (e) {
    if (e.key === 'Enter') { e.preventDefault(); searchTable(); }
    if (e.key === 'Escape') {
      if (searchBox.value) { searchBox.value = ''; searchTable(); }
      else searchBox.blur();
    }
  });
}
if (searchClear) searchClear.addEventListener('click', function () {
  if (!searchBox) return;
  searchBox.value = '';
  searchTable();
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
      if (searchBox && searchBox.value) { searchBox.value = ''; searchTable(); return; }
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

/* ---------- LaTeX / MathJax rendering ----------
   Supports inline \(...\), $...$ and display \[...\], $$...$$.
   MathJax is loaded lazily from a CDN; existing viewer interactions remain unchanged. */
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
/* Convert the transcript's parenthesized LaTeX notation into MathJax delimiters.
   The source conversation commonly contains (BC_i) or (BC_{\text{shared}})
   without \( ... \) delimiters. MathJax will not typeset those by itself. */
function prepareRawMath(main) {
  if (!main || main.dataset.mathPrepared === 'true') return;
  var walker = doc.createTreeWalker(main, window.NodeFilter.SHOW_TEXT, {
    acceptNode: function (node) {
      var parent = node.parentElement;
      if (!parent) return window.NodeFilter.FILTER_REJECT;
      if (parent.closest('script,style,textarea,pre,code,button,svg,mjx-container,[data-no-math]'))
        return window.NodeFilter.FILTER_REJECT;
      return /\((?:(?:BC|T|V)_i|(?:BC|T|V)_\{\\+text\{(?:shared|total)\}\})\)/.test(node.nodeValue)
        ? window.NodeFilter.FILTER_ACCEPT : window.NodeFilter.FILTER_REJECT;
    }
  });
  var nodes = [], current;
  while ((current = walker.nextNode())) nodes.push(current);
  nodes.forEach(function (node) {
    node.nodeValue = node.nodeValue.replace(
      /\(((?:BC|T|V)_i|(?:BC|T|V)_\{\\+text\{(?:shared|total)\}\})\)/g,
      function (_, expression) {
        expression = expression.replace(/\\+text/g, '\\text');
        return '\\(' + expression + '\\)';
      }
    );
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
  Array.prototype.forEach.call(doc.querySelectorAll('.doc-table tbody tr'), function (row) {
    Array.prototype.forEach.call(row.cells, function (c) {
      if (!c.dataset.origHtml) c.dataset.origHtml = c.innerHTML;
    });
  });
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
})();
