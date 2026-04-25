'use strict';

var CharacterWindow = (function () {
  var _isOpen = false;
  var _mode = 'self'; // 'self' | 'inspect'
  var _lastEquipment = [];
  var _lastStats = {};
  var _charId = null;
  var _currentTab = 'inventory'; // 'inventory' | 'journal' | 'quests'

  // Callbacks injected by game.html
  var _callbacks = {
    loadAchievements: null,  // async (charId) → [{id,name,...}]
    loadQuests:       null,  // async (charId) → [{id,name,...}]
    trackAchievement: null,  // async (charId, achId, tracked)
    trackQuest:       null,  // (questId, tracked)
    abandonQuest:     null   // (questId)
  };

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

    var content;
    if (filled && item.imageFilename) {
      content = '<img src="/img/items/' + esc(item.imageFilename) + '" alt="' + esc(item.name) + '" '
        + 'style="width:100%;height:100%;object-fit:cover;position:absolute;inset:0;border-radius:2px;">';
    } else if (filled && item.icon) {
      content = '<span style="font-size:22px;line-height:1;">' + esc(item.icon) + '</span>';
    } else if (filled) {
      content = '<span style="font-size:10px;color:#fbbf24;text-align:center;line-height:1.2;margin-top:1px;'
        + 'max-width:66px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;display:block;">'
        + esc(item.name.length > 9 ? item.name.slice(0, 9) + '\u2026' : item.name) + '</span>';
    } else {
      content = '<span style="font-size:18px;color:#1e3a5f;line-height:1;">\u2014</span>';
    }

    // Slot label — floats over image when filled, normal otherwise
    var labelStyle = 'font-size:9px;line-height:1;text-transform:uppercase;letter-spacing:.03em;z-index:1;position:relative;';
    if (filled && (item.imageFilename || item.icon)) {
      labelStyle += 'position:absolute;top:1px;left:2px;color:#94a3b8;background:rgba(0,0,0,0.65);padding:0 2px;border-radius:1px;';
    } else {
      labelStyle += 'color:#475569;';
    }

    return '<div class="cw-eq-slot" data-slot="' + esc(slotDef.id) + '" '
      + 'style="width:72px;height:46px;border:1px solid ' + borderCol + ';border-radius:3px;background:' + bg + ';'
      + 'display:flex;flex-direction:column;align-items:center;justify-content:center;padding:2px 3px;'
      + 'box-sizing:border-box;cursor:' + (filled ? 'pointer' : 'default') + ';position:relative;overflow:hidden;">'
      + '<span style="' + labelStyle + '">' + esc(slotDef.label) + '</span>'
      + content
      + '</div>';
  }

  function renderPaperdoll(items) {
    var map = buildEquippedMap(items);
    var lEl = document.getElementById('cw-slots-left');
    var rEl = document.getElementById('cw-slots-right');
    if (lEl) lEl.innerHTML = SLOTS_LEFT.map(function (s) { return slotBoxHtml(s, map); }).join('');
    if (rEl) rEl.innerHTML = SLOTS_RIGHT.map(function (s) { return slotBoxHtml(s, map); }).join('');

    // Attach rich tooltips to filled slots
    if (typeof InventoryTooltip !== 'undefined') {
      [lEl, rEl].forEach(function (container) {
        if (!container) return;
        container.querySelectorAll('.cw-eq-slot').forEach(function (slotEl) {
          var slotId = slotEl.getAttribute('data-slot');
          var item = map[slotId];
          if (item) InventoryTooltip.attachTooltip(slotEl, item);
        });
      });
    }
  }

  // ── Stats panel ─────────────────────────────────────────────────────────────
  // Map from short key → full DB stat name sent to server
  var STAT_DB_NAME = { str:'strength', agi:'agility', int:'intelligence', wis:'wisdom', vit:'constitution', lck:'charisma' };

  function renderStats(stats) {
    var el = document.getElementById('cw-stats-body');
    if (!el) return;
    var sp = stats.statPoints || 0;
    var html = '';

    // Unspent stat points banner
    if (sp > 0) {
      html += '<div style="margin-bottom:6px;padding:4px 6px;background:#1c2d1c;border:1px solid #4ade80;'
        + 'border-radius:3px;color:#4ade80;font-size:11px;font-weight:600;text-align:center;">'
        + sp + ' unspent stat point' + (sp !== 1 ? 's' : '') + '</div>';
    }

    if (stats.level !== undefined) html += row('Level', stats.level, '#4ade80');
    if (stats.health !== undefined && stats.maxHealth !== undefined)
      html += row('HP', stats.health + '/' + stats.maxHealth, '#f87171');
    if (stats.mana !== undefined && stats.maxMana !== undefined)
      html += row('MP', stats.mana + '/' + stats.maxMana, '#60a5fa');
    if (html) html += '<div style="height:5px;"></div>';

    [['str','Strength'],['agi','Agility'],['int','Intellect'],
     ['wis','Wisdom'],['vit','Vitality'],['lck','Luck']].forEach(function (p) {
      if (stats[p[0]] !== undefined) html += statRow(p[1], stats[p[0]], p[0], sp);
    });

    el.innerHTML = html
      || '<span style="color:#334155;font-size:11px;font-style:italic;">No data</span>';

    // Attach + button listeners after innerHTML set
    if (sp > 0 && _mode === 'self') {
      el.querySelectorAll('.cw-stat-plus').forEach(function (btn) {
        btn.addEventListener('click', function () {
          var key = btn.getAttribute('data-stat');
          var dbStat = STAT_DB_NAME[key];
          if (!dbStat) return;
          document.dispatchEvent(new CustomEvent('cw:allocate_stat', { detail: { stat: dbStat } }));
        });
      });
    }
  }

  function row(label, val, valColor) {
    var vc = valColor || '#e2e8f0';
    return '<div style="display:flex;justify-content:space-between;padding:3px 0;border-bottom:1px solid #0f172a;">'
      + '<span style="color:#64748b;font-size:11px;">' + esc(label) + '</span>'
      + '<span style="color:' + vc + ';font-size:11px;font-weight:600;">' + esc(String(val)) + '</span>'
      + '</div>';
  }

  function statRow(label, val, key, statPoints) {
    var plusBtn = (statPoints > 0 && _mode === 'self')
      ? '<button class="cw-stat-plus" data-stat="' + esc(key) + '" title="Spend 1 stat point on ' + esc(label) + '" '
        + 'style="margin-left:4px;padding:0 5px;background:#1c2d1c;border:1px solid #4ade80;border-radius:3px;'
        + 'color:#4ade80;font-size:11px;cursor:pointer;line-height:1.4;">+</button>'
      : '';
    return '<div style="display:flex;justify-content:space-between;align-items:center;padding:3px 0;border-bottom:1px solid #0f172a;">'
      + '<span style="color:#64748b;font-size:11px;">' + esc(label) + '</span>'
      + '<span style="display:flex;align-items:center;">'
        + '<span style="color:#e2e8f0;font-size:11px;font-weight:600;">' + esc(String(val)) + '</span>'
        + plusBtn
      + '</span>'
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
      '#cw-tab-bar { display:flex; flex-shrink:0; background:#1e293b;',
        'border-bottom:1px solid #334155; }',
      '.cw-tab { flex:1; padding:5px 8px; font-size:10px; font-weight:600;',
        'text-transform:uppercase; letter-spacing:.05em; background:none; border:none;',
        'border-bottom:2px solid transparent; color:#475569; cursor:pointer;',
        'transition:color .15s,border-color .15s; }',
      '.cw-tab:hover { color:#94a3b8; }',
      '.cw-tab.active { color:#f59e0b; border-bottom-color:#f59e0b; }',
      '#cw-body { display:flex; flex:1; overflow:hidden; min-height:0; }',
      /* Inventory tab — three-column layout */
      '#cw-pane-inventory { display:flex; flex:1; overflow:hidden; min-height:0; }',
      '#cw-inv-list { width:192px; flex-shrink:0; display:flex; flex-direction:column;',
        'border-right:1px solid #1e293b; overflow:hidden; }',
      '#cw-paperdoll-col { flex:1; display:flex; flex-direction:column; align-items:center;',
        'padding:12px 8px; overflow-y:auto; border-right:1px solid #1e293b; }',
      '#cw-stats-col { width:175px; flex-shrink:0; display:flex; flex-direction:column; overflow:hidden; }',
      '#cw-stats-body { flex:1; overflow-y:auto; padding:8px 10px; }',
      /* Journal / Quests tabs — full-width single panel */
      '#cw-pane-journal,#cw-pane-quests { display:none; flex:1; overflow-y:auto;',
        'flex-direction:column; padding:6px 8px; }',
      '#cw-resize { position:absolute; bottom:0; right:0; width:18px; height:18px;',
        'cursor:se-resize; background:linear-gradient(135deg,transparent 40%,#334155 40%,#334155 60%,transparent 60%); }',
    ].join(' ');
    document.head.appendChild(style);

    var win = document.createElement('div');
    win.id = 'char-window';
    win.innerHTML = [
      // ── Title bar (drag handle) ────────────────────────────────────────────
      '<div id="cw-header">',
        '<span id="cw-title">Character</span>',
        '<button id="cw-close" title="Close">&times;</button>',
      '</div>',

      // ── Full-width tab bar ─────────────────────────────────────────────────
      '<div id="cw-tab-bar">',
        '<button class="cw-tab active" id="cw-tab-inventory"',
          ' onclick="CharacterWindow._switchTab(\'inventory\')">Inventory</button>',
        '<button class="cw-tab" id="cw-tab-journal"',
          ' onclick="CharacterWindow._switchTab(\'journal\')">Journal</button>',
        '<button class="cw-tab" id="cw-tab-quests"',
          ' onclick="CharacterWindow._switchTab(\'quests\')">Quests</button>',
      '</div>',

      // ── Body — contains all panes; only one visible at a time ──────────────
      '<div id="cw-body">',

        // PANE: Inventory (three-column layout)
        '<div id="cw-pane-inventory">',

          // Left — inventory list
          '<div id="cw-inv-list">',
            '<div style="display:flex;align-items:center;justify-content:flex-end;',
              'padding:3px 8px;border-bottom:1px solid #1e293b;flex-shrink:0;">',
              '<button id="inv-sort-btn" style="color:#94a3b8;font-size:10px;background:#1e293b;',
                'border:1px solid #334155;border-radius:3px;padding:1px 7px;cursor:pointer;',
                'line-height:1.5;" title="Sort and compact inventory">Sort</button>',
            '</div>',
            '<div id="inv-weight-panel" style="flex-shrink:0;"></div>',
            '<div id="inventory-content" style="flex:1;overflow-y:auto;padding:4px;"></div>',
          '</div>',

          // Centre — paperdoll
          '<div id="cw-paperdoll-col">',
            '<div style="display:grid;grid-template-columns:72px 88px 72px;gap:8px;',
              'align-items:center;justify-items:center;">',
              '<div id="cw-slots-left" style="display:flex;flex-direction:column;gap:4px;"></div>',
              '<div id="cw-silhouette" style="background:#080f1a;border:1px solid #1e293b;',
                'border-radius:6px;padding:10px 8px;display:flex;align-items:center;justify-content:center;">',
                silhouetteSvg(),
              '</div>',
              '<div id="cw-slots-right" style="display:flex;flex-direction:column;gap:4px;"></div>',
            '</div>',
            '<div style="margin-top:10px;width:100%;max-width:260px;">',
              '<div style="color:#475569;font-size:9px;font-weight:600;text-transform:uppercase;',
                'letter-spacing:.04em;margin-bottom:4px;">Status Effects</div>',
              '<div id="status-effects" style="display:flex;flex-direction:column;gap:2px;">',
                '<span style="color:#1e293b;font-size:10px;font-style:italic;">No active effects</span>',
              '</div>',
            '</div>',
          '</div>',

          // Right — stats
          '<div id="cw-stats-col">',
            '<div style="padding:5px 10px;border-bottom:1px solid #1e293b;flex-shrink:0;">',
              '<span style="color:#94a3b8;font-size:10px;font-weight:600;text-transform:uppercase;',
                'letter-spacing:.05em;">Stats</span>',
            '</div>',
            '<div id="cw-stats-body"></div>',
          '</div>',

        '</div>',

        // PANE: Journal (full-width, hidden by default)
        '<div id="cw-pane-journal"></div>',

        // PANE: Quests (full-width, hidden by default)
        '<div id="cw-pane-quests"></div>',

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

  // ── Tab management ──────────────────────────────────────────────────────────
  var _TABS = ['inventory', 'journal', 'quests'];

  function _switchTab(tab) {
    _currentTab = tab;
    _TABS.forEach(function (t) {
      var btn  = document.getElementById('cw-tab-' + t);
      var pane = document.getElementById('cw-pane-' + t);
      var isActive = t === tab;
      if (btn)  { btn.classList.toggle('active', isActive); }
      if (pane) { pane.style.display = isActive ? 'flex' : 'none'; }
    });
    if (tab === 'journal') loadJournal();
    if (tab === 'quests')  loadQuestsTab();
  }

  function _esc(s) { return String(s || '').replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;').replace(/"/g,'&quot;'); }

  function _progressBar(current, required, color) {
    var pct = Math.min(100, required > 0 ? Math.round(current / required * 100) : 100);
    return '<div style="height:4px;background:#1e293b;border-radius:2px;margin:2px 0;">'
      + '<div style="height:4px;background:' + (color || '#f59e0b') + ';border-radius:2px;width:' + pct + '%;transition:width .3s;"></div>'
      + '</div>';
  }

  function _rewardLabel(rew) {
    if (!rew) return '';
    var parts = [];
    if (rew.xp)     parts.push(rew.xp + ' XP');
    if (rew.copper) parts.push(rew.copper + ' copper');
    if (rew.sp)     parts.push(rew.sp + ' SP');
    return parts.length ? '<span style="color:#64748b;font-size:9px;">' + parts.join(' · ') + '</span>' : '';
  }

  function loadJournal() {
    var pane = document.getElementById('cw-pane-journal');
    if (!pane) return;
    if (!_callbacks.loadAchievements || !_charId) {
      pane.innerHTML = '<p style="color:#475569;font-size:11px;padding:8px;text-align:center;font-style:italic;">Journal unavailable.</p>';
      return;
    }
    pane.innerHTML = '<p style="color:#475569;font-size:11px;padding:8px;text-align:center;">Loading…</p>';
    _callbacks.loadAchievements(_charId).then(function (achievements) {
      if (!achievements) { pane.innerHTML = '<p style="color:#ef4444;font-size:11px;padding:8px;">Failed to load.</p>'; return; }

      var available  = achievements.filter(function (a) { return !a.unlocked; });
      var completed  = achievements.filter(function (a) { return  a.unlocked; });

      var html = '';

      // ── Available ──
      html += '<div style="color:#94a3b8;font-size:9px;font-weight:700;text-transform:uppercase;'
            + 'letter-spacing:.06em;padding:4px 6px 2px;border-bottom:1px solid #1e293b;">Achievements</div>';

      if (!available.length) {
        html += '<p style="color:#475569;font-size:10px;padding:6px 8px;font-style:italic;">None available at your level.</p>';
      } else {
        available.forEach(function (a) {
          var pct = a.required > 0 ? Math.min(100, Math.round(a.current / a.required * 100)) : 0;
          html += '<div id="cw-ach-' + a.id + '" style="padding:5px 6px;border-bottom:1px solid #0f172a;">'
            + '<div style="display:flex;align-items:flex-start;justify-content:space-between;gap:4px;">'
              + '<div style="flex:1;min-width:0;">'
                + '<div style="color:#cbd5e1;font-size:10px;font-weight:600;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;" title="' + _esc(a.name) + '">' + _esc(a.name) + '</div>'
                + '<div style="color:#475569;font-size:9px;margin:1px 0;">' + _esc(a.description) + '</div>'
                + _progressBar(a.current, a.required, '#3b82f6')
                + '<div style="display:flex;justify-content:space-between;">'
                  + '<span style="color:#64748b;font-size:9px;">'
                    + (a.target_name ? _esc(a.type) + ' ' + _esc(a.target_name) : _esc(a.type))
                    + ' · ' + a.current + '/' + a.required
                  + '</span>'
                  + _rewardLabel(a.rewards)
                + '</div>'
              + '</div>'
              + '<button onclick="CharacterWindow._trackAch(' + a.id + ',' + (!a.tracked) + ')" '
                + 'id="cw-track-ach-' + a.id + '" '
                + 'style="flex-shrink:0;font-size:9px;padding:2px 6px;border-radius:3px;cursor:pointer;'
                + (a.tracked
                  ? 'background:#1e3a5f;border:1px solid #3b82f6;color:#93c5fd;'
                  : 'background:#334155;border:1px solid #64748b;color:#cbd5e1;')
                + '" title="' + (a.tracked ? 'Untrack' : 'Track') + '">'
                + (a.tracked ? '★ Tracked' : '☆ Track')
              + '</button>'
            + '</div>'
          + '</div>';
        });
      }

      // ── Completed ──
      if (completed.length) {
        html += '<div style="color:#94a3b8;font-size:9px;font-weight:700;text-transform:uppercase;'
              + 'letter-spacing:.06em;padding:6px 6px 2px;border-bottom:1px solid #1e293b;border-top:1px solid #1e293b;margin-top:4px;">Completed</div>';
        completed.forEach(function (a) {
          html += '<div style="padding:4px 6px;border-bottom:1px solid #0f172a;opacity:.65;">'
            + '<div style="color:#22c55e;font-size:10px;font-weight:600;">✓ ' + _esc(a.name) + '</div>'
            + '<div style="color:#475569;font-size:9px;">' + _esc(a.description) + '</div>'
            + '</div>';
        });
      }

      pane.innerHTML = html;
    }).catch(function () {
      pane.innerHTML = '<p style="color:#ef4444;font-size:11px;padding:8px;">Error loading journal.</p>';
    });
  }

  function loadQuestsTab() {
    var pane = document.getElementById('cw-pane-quests');
    if (!pane) return;
    if (!_callbacks.loadQuests || !_charId) {
      pane.innerHTML = '<p style="color:#475569;font-size:11px;padding:8px;text-align:center;font-style:italic;">Quest data unavailable.</p>';
      return;
    }
    pane.innerHTML = '<p style="color:#475569;font-size:11px;padding:8px;text-align:center;">Loading…</p>';
    _callbacks.loadQuests(_charId).then(function (quests) {
      if (!quests) { pane.innerHTML = '<p style="color:#ef4444;font-size:11px;padding:8px;">Failed to load.</p>'; return; }

      var active    = quests.filter(function (q) { return q.status === 'in_progress'; });
      var completed = quests.filter(function (q) { return q.status === 'completed'; });
      var html = '';

      // ── Active ──
      html += '<div style="color:#94a3b8;font-size:9px;font-weight:700;text-transform:uppercase;'
            + 'letter-spacing:.06em;padding:4px 6px 2px;border-bottom:1px solid #1e293b;">Active Quests</div>';
      if (!active.length) {
        html += '<p style="color:#475569;font-size:10px;padding:6px 8px;font-style:italic;">No active quests.</p>';
      } else {
        active.forEach(function (q) {
          html += '<div style="padding:5px 6px;border-bottom:1px solid #0f172a;">'
            + '<div style="display:flex;align-items:flex-start;justify-content:space-between;gap:4px;">'
              + '<div style="flex:1;min-width:0;">'
                + '<div style="color:#fbbf24;font-size:10px;font-weight:600;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;" title="' + _esc(q.name) + '">' + _esc(q.name) + '</div>';
          (q.objectives || []).forEach(function (obj) {
            html += '<div style="color:#64748b;font-size:9px;margin:1px 0;">' + _esc(obj.description) + '</div>'
                  + _progressBar(obj.current, obj.count, '#f59e0b')
                  + '<div style="color:#64748b;font-size:9px;">' + obj.current + '/' + obj.count + '</div>';
          });
          html += '</div>'
              + '<div style="display:flex;flex-direction:column;gap:3px;flex-shrink:0;">'
              + '<button onclick="CharacterWindow._trackQuest(' + q.id + ',' + (!q.tracked) + ')"'
                + ' id="cw-track-q-' + q.id + '"'
                + ' style="font-size:9px;padding:2px 6px;border-radius:3px;cursor:pointer;'
                + (q.tracked
                  ? 'background:#1e3a5f;border:1px solid #3b82f6;color:#93c5fd;'
                  : 'background:#334155;border:1px solid #64748b;color:#cbd5e1;')
                + '" title="' + (q.tracked ? 'Untrack' : 'Track') + '">'
                + (q.tracked ? '★ Tracked' : '☆ Track')
              + '</button>'
              + '<button onclick="CharacterWindow._abandonQuestBtn(this)"'
                + ' data-quest-id="' + q.id + '" data-quest-name="' + _esc(q.name) + '"'
                + ' style="font-size:9px;padding:2px 6px;border-radius:3px;cursor:pointer;'
                + 'background:#3b0000;border:1px solid #7f1d1d;color:#fca5a5;" title="Abandon quest">'
                + 'Abandon'
              + '</button>'
              + '</div>'
            + '</div>'
          + '</div>';
        });
      }

      // ── Completed ──
      if (completed.length) {
        html += '<div style="color:#94a3b8;font-size:9px;font-weight:700;text-transform:uppercase;'
              + 'letter-spacing:.06em;padding:6px 6px 2px;border-bottom:1px solid #1e293b;border-top:1px solid #1e293b;margin-top:4px;">Completed</div>';
        completed.forEach(function (q) {
          html += '<div style="padding:4px 6px;border-bottom:1px solid #0f172a;opacity:.7;">'
            + '<div style="color:#22c55e;font-size:10px;font-weight:600;">✓ ' + _esc(q.name) + '</div>'
            + (q.description ? '<div style="color:#475569;font-size:9px;">' + _esc(q.description) + '</div>' : '')
            + '</div>';
        });
      }

      if (!active.length && !completed.length) {
        html = '<p style="color:#475569;font-size:11px;padding:8px;text-align:center;font-style:italic;">No quests yet.</p>';
      }

      pane.innerHTML = html;
    }).catch(function () {
      pane.innerHTML = '<p style="color:#ef4444;font-size:11px;padding:8px;">Error loading quests.</p>';
    });
  }

  function _trackAch(achId, tracked) {
    if (!_callbacks.trackAchievement || !_charId) return;
    _callbacks.trackAchievement(_charId, achId, tracked).then(function () {
      loadJournal();
    });
  }

  function _trackQuest(questId, tracked) {
    if (!_callbacks.trackQuest) return;
    _callbacks.trackQuest(questId, tracked);
    // Optimistic UI update: reload after brief delay for WS round-trip
    setTimeout(loadQuestsTab, 400);
  }

  function _abandonQuestBtn(btn) {
    var questId   = parseInt(btn.getAttribute('data-quest-id'), 10);
    var questName = btn.getAttribute('data-quest-name') || 'this quest';
    _abandonQuest(questId, questName);
  }

  function _abandonQuest(questId, questName) {
    if (!_callbacks.abandonQuest) return;
    if (!confirm('Abandon "' + questName + '"? Your progress will be lost.')) return;
    _callbacks.abandonQuest(questId);
    setTimeout(loadQuestsTab, 400);
  }

  // Called by game.html when an achievement_progress WS message arrives
  function onAchievementProgress(achId, current, required) {
    // If journal is open, update the progress bar in-place
    var row = document.getElementById('cw-ach-' + achId);
    if (!row) return;
    // Just reload the whole journal — it's cheap enough at this scale
    if (_currentTab === 'journal') loadJournal();
  }

  // ── Public API ───────────────────────────────────────────────────────────────
  function open(mode, charData) {
    build();
    _mode = mode || 'self';
    _isOpen = true;
    if (charData && charData.charId) _charId = charData.charId;

    var titleEl = document.getElementById('cw-title');
    var tabBar  = document.getElementById('cw-tab-bar');
    var name    = (charData && charData.name) ? charData.name : (_mode === 'inspect' ? 'Player' : 'Character');

    if (_mode === 'inspect') {
      if (titleEl) titleEl.textContent = 'Inspecting: ' + name;
      // Hide tab bar and show only paperdoll/stats for inspect mode
      if (tabBar) tabBar.style.display = 'none';
      _TABS.forEach(function (t) {
        var pane = document.getElementById('cw-pane-' + t);
        if (pane) pane.style.display = (t === 'inventory') ? 'flex' : 'none';
      });
      var invList = document.getElementById('cw-inv-list');
      if (invList) invList.style.display = 'none';
    } else {
      if (titleEl) titleEl.textContent = name;
      if (tabBar) tabBar.style.display = 'flex';
      var invList2 = document.getElementById('cw-inv-list');
      if (invList2) invList2.style.display = 'flex';
      // Restore to inventory tab when opening
      _switchTab('inventory');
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

  function init(opts) {
    if (opts && opts.charId)           _charId = opts.charId;
    if (opts && opts.loadAchievements) _callbacks.loadAchievements = opts.loadAchievements;
    if (opts && opts.loadQuests)       _callbacks.loadQuests       = opts.loadQuests;
    if (opts && opts.trackAchievement) _callbacks.trackAchievement = opts.trackAchievement;
    if (opts && opts.trackQuest)       _callbacks.trackQuest       = opts.trackQuest;
    if (opts && opts.abandonQuest)     _callbacks.abandonQuest     = opts.abandonQuest;
    build();
  }

  function setCharId(id) { _charId = id; }
  function isOpen() { return _isOpen; }
  function getMode() { return _mode; }

  return {
    init: init,
    open: open, close: close, toggle: toggle,
    updateEquipment: updateEquipment, updateStats: updateStats,
    isOpen: isOpen, getMode: getMode,
    setCharId: setCharId,
    onAchievementProgress: onAchievementProgress,
    // Exposed for inline onclick in generated HTML
    _switchTab: _switchTab,
    _trackAch:  _trackAch,
    _trackQuest: _trackQuest,
    _abandonQuestBtn: _abandonQuestBtn,
    _abandonQuest: _abandonQuest
  };
})();

if (typeof module !== 'undefined' && module.exports) {
  module.exports = CharacterWindow;
}
