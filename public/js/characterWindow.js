'use strict';

var CharacterWindow = (function () {
  var _isOpen = false;
  var _mode = 'self'; // 'self' | 'inspect'
  var _lastEquipment = [];
  var _lastStats = {};

  // Equipment slots: 6 left of silhouette, 6 right
  var SLOTS_LEFT = [
    { id: 'head',     label: 'Head' },
    { id: 'neck',     label: 'Neck' },
    { id: 'back',     label: 'Back' },
    { id: 'chest',    label: 'Chest' },
    { id: 'waist',    label: 'Waist' },
    { id: 'hands',    label: 'Hands' },
  ];
  var SLOTS_RIGHT = [
    { id: 'weapon',   label: 'Weapon' },
    { id: 'off_hand', label: 'Off-Hand' },
    { id: 'legs',     label: 'Legs' },
    { id: 'feet',     label: 'Feet' },
    { id: 'ring',     label: 'Ring 1' },
    { id: 'ring_2',   label: 'Ring 2' },
  ];
  // Server may send 'main_hand' or 'ring_1' — normalize to our slot IDs
  var SLOT_ALIASES = { main_hand: 'weapon', ring_1: 'ring' };

  function esc(s) {
    return String(s)
      .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;').replace(/'/g, '&#39;');
  }

  // ── Silhouette SVG ──────────────────────────────────────────────────────────
  function silhouetteSvg() {
    return '<svg viewBox="0 0 60 140" xmlns="http://www.w3.org/2000/svg" '
      + 'style="width:60px;height:140px;display:block;">'
      // head
      + '<ellipse cx="30" cy="14" rx="11" ry="12" fill="#1e293b" stroke="#475569" stroke-width="1.5"/>'
      // neck
      + '<rect x="25" y="25" width="10" height="7" fill="#1e293b" stroke="#475569" stroke-width="1.5"/>'
      // torso
      + '<path d="M10 32 L50 32 L46 74 L14 74 Z" fill="#1e293b" stroke="#475569" stroke-width="1.5"/>'
      // left arm
      + '<path d="M10 32 L2 34 L1 74 L10 74 L13 40 Z" fill="#1e293b" stroke="#475569" stroke-width="1.5"/>'
      // right arm
      + '<path d="M50 32 L58 34 L59 74 L50 74 L47 40 Z" fill="#1e293b" stroke="#475569" stroke-width="1.5"/>'
      // left leg
      + '<path d="M14 74 L10 138 L26 138 L30 90 Z" fill="#1e293b" stroke="#475569" stroke-width="1.5"/>'
      // right leg
      + '<path d="M46 74 L50 138 L34 138 L30 90 Z" fill="#1e293b" stroke="#475569" stroke-width="1.5"/>'
      + '</svg>';
  }

  // ── Paperdoll ───────────────────────────────────────────────────────────────
  function buildEquippedMap(items) {
    var map = {};
    (items || []).forEach(function (it) {
      if (!it) return;
      var slot = it.equipmentSlot || it.equipment_slot;
      if (!slot) return;
      slot = SLOT_ALIASES[slot] || slot;
      map[slot] = it;
    });
    return map;
  }

  function slotBoxHtml(slotDef, map) {
    var item = map[slotDef.id];
    var filled = item && item.name;
    var borderCol = filled ? '#475569' : '#1e3a5f';
    var bg        = filled ? '#0f172a'  : '#080f1a';
    var label = filled
      ? '<span style="font-size:10px;color:#fbbf24;text-align:center;line-height:1.2;margin-top:1px;'
        + 'max-width:66px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;display:block;">'
        + esc(item.name.length > 9 ? item.name.slice(0, 9) + '\u2026' : item.name) + '</span>'
      : '<span style="font-size:18px;color:#1e3a5f;line-height:1;">\u2014</span>';
    return '<div class="cw-eq-slot" data-slot="' + esc(slotDef.id) + '" '
      + 'title="' + esc(filled ? slotDef.label + ': ' + item.name : slotDef.label + ' (empty)') + '" '
      + 'style="width:72px;height:46px;border:1px solid ' + borderCol + ';border-radius:3px;background:' + bg + ';'
      + 'display:flex;flex-direction:column;align-items:center;justify-content:center;padding:2px 3px;'
      + 'box-sizing:border-box;cursor:default;">'
      + '<span style="font-size:9px;color:#475569;line-height:1;text-transform:uppercase;letter-spacing:.03em;">'
        + esc(slotDef.label) + '</span>'
      + label
      + '</div>';
  }

  function renderPaperdoll(items) {
    var map = buildEquippedMap(items);
    var lEl = document.getElementById('cw-slots-left');
    var rEl = document.getElementById('cw-slots-right');
    if (lEl) lEl.innerHTML = SLOTS_LEFT.map(function (s) { return slotBoxHtml(s, map); }).join('');
    if (rEl) rEl.innerHTML = SLOTS_RIGHT.map(function (s) { return slotBoxHtml(s, map); }).join('');
  }

  // ── Stats panel ─────────────────────────────────────────────────────────────
  function renderStats(stats) {
    var el = document.getElementById('cw-stats-body');
    if (!el) return;
    var html = '';
    if (stats.level !== undefined) {
      html += row('Level', stats.level, '#4ade80');
    }
    if (stats.health !== undefined && stats.maxHealth !== undefined) {
      html += row('HP', stats.health + '/' + stats.maxHealth, '#f87171');
    }
    if (stats.mana !== undefined && stats.maxMana !== undefined) {
      html += row('MP', stats.mana + '/' + stats.maxMana, '#60a5fa');
    }
    if (html) html += '<div style="height:5px;"></div>';
    [['str','Strength'],['agi','Agility'],['int','Intellect'],
     ['wis','Wisdom'],['vit','Vitality'],['lck','Luck']].forEach(function (p) {
      if (stats[p[0]] !== undefined) html += row(p[1], stats[p[0]]);
    });
    el.innerHTML = html
      || '<span style="color:#334155;font-size:11px;font-style:italic;">No data</span>';
  }

  function row(label, val, valColor) {
    var vc = valColor || '#e2e8f0';
    return '<div style="display:flex;justify-content:space-between;padding:3px 0;border-bottom:1px solid #0f172a;">'
      + '<span style="color:#64748b;font-size:11px;">' + esc(label) + '</span>'
      + '<span style="color:' + vc + ';font-size:11px;font-weight:600;">' + esc(String(val)) + '</span>'
      + '</div>';
  }

  // ── Drag ────────────────────────────────────────────────────────────────────
  function initDrag(winEl, handleEl) {
    var active = false, sx, sy, sl, st;
    handleEl.addEventListener('mousedown', function (e) {
      if (e.button !== 0) return;
      active = true;
      sx = e.clientX; sy = e.clientY;
      sl = parseInt(winEl.style.left) || 80;
      st = parseInt(winEl.style.top)  || 60;
      e.preventDefault();
    });
    document.addEventListener('mousemove', function (e) {
      if (!active) return;
      winEl.style.left = Math.max(0, Math.min(sl + e.clientX - sx, window.innerWidth  - 120)) + 'px';
      winEl.style.top  = Math.max(0, Math.min(st + e.clientY - sy, window.innerHeight -  40)) + 'px';
    });
    document.addEventListener('mouseup', function () {
      if (!active) return;
      active = false;
      savePos(winEl);
    });
  }

  // ── Resize ───────────────────────────────────────────────────────────────────
  function initResize(winEl, handleEl) {
    var active = false, ox, oy, ow, oh;
    handleEl.addEventListener('mousedown', function (e) {
      if (e.button !== 0) return;
      active = true;
      ox = e.clientX; oy = e.clientY;
      ow = winEl.offsetWidth; oh = winEl.offsetHeight;
      e.preventDefault(); e.stopPropagation();
    });
    document.addEventListener('mousemove', function (e) {
      if (!active) return;
      winEl.style.width  = Math.max(500, ow + e.clientX - ox) + 'px';
      winEl.style.height = Math.max(380, oh + e.clientY - oy) + 'px';
    });
    document.addEventListener('mouseup', function () {
      if (!active) return;
      active = false;
      saveSize(winEl);
    });
  }

  function savePos(el) {
    try { localStorage.setItem('charwin_pos', JSON.stringify({ left: el.style.left, top: el.style.top })); } catch (e) {}
  }
  function saveSize(el) {
    try { localStorage.setItem('charwin_size', JSON.stringify({ width: el.style.width, height: el.style.height })); } catch (e) {}
  }
  function restoreGeometry(el) {
    try {
      var p = JSON.parse(localStorage.getItem('charwin_pos')  || 'null');
      if (p) { el.style.left = p.left; el.style.top = p.top; }
      var s = JSON.parse(localStorage.getItem('charwin_size') || 'null');
      if (s) { el.style.width = s.width; el.style.height = s.height; }
    } catch (e) {}
  }

  // ── Build DOM ────────────────────────────────────────────────────────────────
  function build() {
    if (document.getElementById('char-window')) return;

    // Inject shared styles once
    var style = document.createElement('style');
    style.id = 'cw-styles';
    style.textContent = [
      '#char-window { display:none; flex-direction:column; position:fixed; z-index:500;',
        'left:80px; top:60px; width:730px; height:510px; min-width:500px; min-height:380px;',
        'background:#0f172a; border:1px solid #334155; border-radius:6px;',
        'box-shadow:0 8px 32px rgba(0,0,0,0.75); overflow:hidden; }',
      '#cw-header { display:flex; align-items:center; justify-content:space-between;',
        'padding:7px 12px; background:#1e293b; border-bottom:1px solid #334155;',
        'cursor:move; flex-shrink:0; user-select:none; }',
      '#cw-title  { color:#fbbf24; font-size:13px; font-weight:700; }',
      '#cw-close  { background:none; border:none; color:#475569; font-size:20px; line-height:1;',
        'cursor:pointer; padding:0 4px; transition:color .1s; }',
      '#cw-close:hover { color:#f1f5f9; }',
      '#cw-body   { display:flex; flex:1; overflow:hidden; min-height:0; }',
      '#cw-inv-col { width:192px; flex-shrink:0; display:flex; flex-direction:column;',
        'border-right:1px solid #1e293b; overflow:hidden; }',
      '#cw-paperdoll-col { flex:1; display:flex; flex-direction:column; align-items:center;',
        'padding:12px 8px; overflow-y:auto; border-right:1px solid #1e293b; }',
      '#cw-stats-col { width:158px; flex-shrink:0; display:flex; flex-direction:column; overflow:hidden; }',
      '#cw-stats-body { flex:1; overflow-y:auto; padding:8px 10px; }',
      '#cw-resize { position:absolute; bottom:0; right:0; width:18px; height:18px;',
        'cursor:se-resize; background:linear-gradient(135deg,transparent 40%,#334155 40%,#334155 60%,transparent 60%); }',
    ].join(' ');
    document.head.appendChild(style);

    var win = document.createElement('div');
    win.id = 'char-window';
    win.innerHTML = [
      // Header
      '<div id="cw-header">',
        '<span id="cw-title">Character</span>',
        '<button id="cw-close" title="Close">&times;</button>',
      '</div>',

      // Body
      '<div id="cw-body">',

        // --- Inventory column (own character only) ---
        '<div id="cw-inv-col">',
          '<div style="display:flex;align-items:center;justify-content:space-between;',
            'padding:5px 8px;border-bottom:1px solid #1e293b;flex-shrink:0;">',
            '<span style="color:#94a3b8;font-size:10px;font-weight:600;text-transform:uppercase;',
              'letter-spacing:.05em;">Inventory</span>',
            '<button id="inv-sort-btn" style="color:#94a3b8;font-size:10px;background:#1e293b;',
              'border:1px solid #334155;border-radius:3px;padding:1px 7px;cursor:pointer;',
              'line-height:1.5;" title="Sort and compact inventory">Sort</button>',
          '</div>',
          '<div id="inv-weight-panel" style="flex-shrink:0;"></div>',
          '<div id="inventory-content" style="flex:1;overflow-y:auto;padding:4px;"></div>',
        '</div>',

        // --- Paperdoll column ---
        '<div id="cw-paperdoll-col">',
          // Slot grid: [left slots] [silhouette] [right slots]
          '<div style="display:grid;grid-template-columns:72px 88px 72px;gap:8px;',
            'align-items:center;justify-items:center;">',
            '<div id="cw-slots-left" style="display:flex;flex-direction:column;gap:4px;"></div>',
            '<div id="cw-silhouette" style="background:#080f1a;border:1px solid #1e293b;',
              'border-radius:6px;padding:10px 8px;display:flex;align-items:center;justify-content:center;">',
              silhouetteSvg(),
            '</div>',
            '<div id="cw-slots-right" style="display:flex;flex-direction:column;gap:4px;"></div>',
          '</div>',
          // Status effects
          '<div style="margin-top:10px;width:100%;max-width:260px;">',
            '<div style="color:#475569;font-size:9px;font-weight:600;text-transform:uppercase;',
              'letter-spacing:.04em;margin-bottom:4px;">Status Effects</div>',
            '<div id="status-effects" style="display:flex;flex-direction:column;gap:2px;">',
              '<span style="color:#1e293b;font-size:10px;font-style:italic;">No active effects</span>',
            '</div>',
          '</div>',
        '</div>',

        // --- Stats column ---
        '<div id="cw-stats-col">',
          '<div style="padding:5px 10px;border-bottom:1px solid #1e293b;flex-shrink:0;">',
            '<span style="color:#94a3b8;font-size:10px;font-weight:600;text-transform:uppercase;',
              'letter-spacing:.05em;">Stats</span>',
          '</div>',
          '<div id="cw-stats-body"></div>',
        '</div>',

      '</div>',

      // Resize handle
      '<div id="cw-resize"></div>',
    ].join('');

    document.body.appendChild(win);
    restoreGeometry(win);
    initDrag(win, document.getElementById('cw-header'));
    initResize(win, document.getElementById('cw-resize'));
    document.getElementById('cw-close').addEventListener('click', close);
    document.addEventListener('keydown', function (e) {
      if (e.key === 'Escape' && _isOpen) close();
    });
  }

  // ── Public API ───────────────────────────────────────────────────────────────
  function open(mode, charData) {
    build();
    _mode = mode || 'self';
    _isOpen = true;

    var titleEl = document.getElementById('cw-title');
    var invCol  = document.getElementById('cw-inv-col');
    var name    = (charData && charData.name) ? charData.name : (_mode === 'inspect' ? 'Player' : 'Character');

    if (_mode === 'inspect') {
      if (titleEl) titleEl.textContent = 'Inspecting: ' + name;
      if (invCol)  invCol.style.display = 'none';
    } else {
      if (titleEl) titleEl.textContent = name;
      if (invCol)  invCol.style.display = 'flex';
    }

    renderPaperdoll(_lastEquipment);
    renderStats(_lastStats);

    var win = document.getElementById('char-window');
    if (win) win.style.display = 'flex';
  }

  function close() {
    var win = document.getElementById('char-window');
    if (win) win.style.display = 'none';
    _isOpen = false;
  }

  function toggle(charData) {
    if (_isOpen && _mode === 'self') { close(); } else { open('self', charData); }
  }

  function updateEquipment(items) {
    _lastEquipment = items || [];
    if (_isOpen) renderPaperdoll(_lastEquipment);
  }

  function updateStats(stats) {
    if (!stats) return;
    Object.keys(stats).forEach(function (k) { _lastStats[k] = stats[k]; });
    if (_isOpen) renderStats(_lastStats);
  }

  function init() { build(); }
  function isOpen() { return _isOpen; }
  function getMode() { return _mode; }

  return { init: init, open: open, close: close, toggle: toggle,
           updateEquipment: updateEquipment, updateStats: updateStats,
           isOpen: isOpen, getMode: getMode };
})();

if (typeof module !== 'undefined' && module.exports) {
  module.exports = CharacterWindow;
}
