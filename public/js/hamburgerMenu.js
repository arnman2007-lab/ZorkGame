'use strict';

// HamburgerMenu - Renders a hamburger button in the header (mobile only) and
// a settings panel that slides in from the right when toggled.
// Uses options-injection pattern for testability.

var HamburgerMenu = (function () {
  var BURGER_BTN_ID = 'hamburger-btn';
  var PANEL_ID      = 'settings-panel';
  var BACKDROP_ID   = 'settings-backdrop';
  var MOBILE_BP     = 640;

  // Default settings items shown in the panel
  var SETTINGS_ITEMS = [
    { id: 'setting-sound',     label: 'Sound',     type: 'toggle', storageKey: 'hm_sound',    defaultOn: true  },
    { id: 'setting-combat-log',label: 'Combat Log', type: 'toggle', storageKey: 'hm_combatlog',defaultOn: true  },
    { id: 'setting-timestamps', label: 'Timestamps',type: 'toggle', storageKey: 'hm_timestamps',defaultOn: false }
  ];

  // ── helpers ────────────────────────────────────────────────────────────────

  function getDoc(options) {
    return (options && options.document) || (typeof document !== 'undefined' ? document : null);
  }

  function getWin(options) {
    return (options && options.window) || (typeof window !== 'undefined' ? window : null);
  }

  function getStorage(options) {
    var win = getWin(options);
    return (options && options.storage) || (win && win.localStorage) || null;
  }

  function storageGet(key, options) {
    var store = getStorage(options);
    if (!store) return null;
    try { return store.getItem(key); } catch (e) { return null; }
  }

  function storageSet(key, value, options) {
    var store = getStorage(options);
    if (!store) return;
    try { store.setItem(key, value); } catch (e) { /* ignore */ }
  }

  function isMobile(options) {
    var win = getWin(options);
    return win ? win.innerWidth <= MOBILE_BP : false;
  }

  // ── panel open/close ───────────────────────────────────────────────────────

  function openPanel(options) {
    var doc = getDoc(options);
    if (!doc) return;
    var panel    = doc.getElementById(PANEL_ID);
    var backdrop = doc.getElementById(BACKDROP_ID);
    var win      = getWin(options);
    if (panel)    panel.classList.add('hm-open');
    if (backdrop) backdrop.classList.add('hm-visible');
    if (win && win.document && win.document.body) {
      win.document.body.style.overflow = 'hidden';
    }
  }

  function closePanel(options) {
    var doc = getDoc(options);
    if (!doc) return;
    var panel    = doc.getElementById(PANEL_ID);
    var backdrop = doc.getElementById(BACKDROP_ID);
    var win      = getWin(options);
    if (panel)    panel.classList.remove('hm-open');
    if (backdrop) backdrop.classList.remove('hm-visible');
    if (win && win.document && win.document.body) {
      win.document.body.style.overflow = '';
    }
  }

  function isOpen(options) {
    var doc = getDoc(options);
    if (!doc) return false;
    var panel = doc.getElementById(PANEL_ID);
    if (!panel) return false;
    return panel.classList.contains('hm-open');
  }

  function togglePanel(options) {
    if (isOpen(options)) {
      closePanel(options);
    } else {
      openPanel(options);
    }
  }

  // ── toggle setting ──────────────────────────────────────────────────────────

  function readToggleState(item, options) {
    var stored = storageGet(item.storageKey, options);
    if (stored === null) return item.defaultOn;
    return stored === 'true';
  }

  function buildToggleRow(item, doc, options) {
    var row = doc.createElement('div');
    row.className = 'hm-setting-row';

    var label = doc.createElement('span');
    label.className = 'hm-setting-label';
    label.textContent = item.label;

    var btn = doc.createElement('button');
    btn.setAttribute('type', 'button');
    btn.setAttribute('id', item.id);
    btn.setAttribute('data-setting', item.storageKey);
    btn.setAttribute('role', 'switch');

    var on = readToggleState(item, options);
    btn.setAttribute('aria-checked', String(on));
    btn.className = 'hm-toggle' + (on ? ' hm-toggle-on' : '');
    btn.textContent = on ? 'ON' : 'OFF';

    btn.addEventListener('click', function () {
      var current = btn.getAttribute('aria-checked') === 'true';
      var next = !current;
      btn.setAttribute('aria-checked', String(next));
      btn.textContent = next ? 'ON' : 'OFF';
      if (next) {
        btn.className = 'hm-toggle hm-toggle-on';
      } else {
        btn.className = 'hm-toggle';
      }
      storageSet(item.storageKey, String(next), options);
    });

    row.appendChild(label);
    row.appendChild(btn);
    return row;
  }

  // ── render panel contents ──────────────────────────────────────────────────

  function buildPanel(panelEl, options) {
    var doc = getDoc(options);
    if (!doc || !panelEl) return;

    panelEl.innerHTML = '';

    // Header row
    var header = doc.createElement('div');
    header.className = 'hm-panel-header';

    var title = doc.createElement('span');
    title.className = 'hm-panel-title';
    title.textContent = 'Settings';

    var closeBtn = doc.createElement('button');
    closeBtn.setAttribute('type', 'button');
    closeBtn.setAttribute('id', 'settings-close-btn');
    closeBtn.setAttribute('aria-label', 'Close settings');
    closeBtn.className = 'hm-close-btn';
    closeBtn.textContent = '\u00d7'; // ×

    closeBtn.addEventListener('click', function () {
      closePanel(options);
    });

    header.appendChild(title);
    header.appendChild(closeBtn);
    panelEl.appendChild(header);

    // Settings items
    var body = doc.createElement('div');
    body.className = 'hm-panel-body';

    SETTINGS_ITEMS.forEach(function (item) {
      if (item.type === 'toggle') {
        var row = buildToggleRow(item, doc, options);
        body.appendChild(row);
      }
    });

    panelEl.appendChild(body);
  }

  // ── init ───────────────────────────────────────────────────────────────────

  function init(options) {
    var doc = getDoc(options);
    if (!doc) return;

    var burgerBtn = doc.getElementById(BURGER_BTN_ID);
    var panel     = doc.getElementById(PANEL_ID);
    var backdrop  = doc.getElementById(BACKDROP_ID);

    if (panel) {
      buildPanel(panel, options);
    }

    if (burgerBtn) {
      burgerBtn.addEventListener('click', function () {
        togglePanel(options);
      });
    }

    if (backdrop) {
      backdrop.addEventListener('click', function () {
        closePanel(options);
      });
    }

    // Hide burger button on desktop; show on mobile
    var win = getWin(options);
    if (win) {
      win.addEventListener('resize', function () {
        if (burgerBtn) {
          burgerBtn.style.display = isMobile(options) ? 'inline-flex' : 'none';
        }
        if (!isMobile(options)) {
          closePanel(options);
        }
      });
    }
  }

  // ── public API ─────────────────────────────────────────────────────────────

  return {
    BURGER_BTN_ID:  BURGER_BTN_ID,
    PANEL_ID:       PANEL_ID,
    BACKDROP_ID:    BACKDROP_ID,
    SETTINGS_ITEMS: SETTINGS_ITEMS,
    MOBILE_BP:      MOBILE_BP,
    init:           init,
    openPanel:      openPanel,
    closePanel:     closePanel,
    isOpen:         isOpen,
    togglePanel:    togglePanel,
    buildPanel:     buildPanel
  };
})();

if (typeof module !== 'undefined' && module.exports) {
  module.exports = HamburgerMenu;
}
