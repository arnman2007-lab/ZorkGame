'use strict';

var InventoryContextMenu = (function () {
  var MENU_ID = 'inv-context-menu';
  var ACTIONS = ['use', 'drop', 'examine', 'trade'];
  var LONG_PRESS_DELAY = 500;

  function escapeHtml(str) {
    return String(str)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }

  function getDoc(options) {
    return (options && options.document) || (typeof document !== 'undefined' ? document : null);
  }

  function getMenuEl(options) {
    if (options && options.menuEl) return options.menuEl;
    var doc = getDoc(options);
    if (!doc) return null;
    return doc.getElementById(MENU_ID);
  }

  // buildMenuHtml: actionsArr is optional array of {action, label} or strings.
  // Falls back to ACTIONS if not provided.
  function buildMenuHtml(item, isMobile, actionsArr) {
    var name = (item && item.name) ? escapeHtml(item.name) : 'Item';
    var headerPadding = isMobile ? '10px 16px 8px' : '4px 10px 3px';
    var headerFontSize = isMobile ? '14px' : '11px';
    var itemPadding = isMobile ? '12px 20px' : '5px 12px';
    var itemFontSize = isMobile ? '15px' : '12px';
    var html = '<div class="ctx-header" style="padding:' + headerPadding + ';border-bottom:1px solid rgb(51 65 85);'
      + 'font-weight:bold;color:rgb(251 191 36);font-size:' + headerFontSize + ';">' + name + '</div>';
    var list = Array.isArray(actionsArr) ? actionsArr : ACTIONS;
    list.forEach(function (entry) {
      var action = typeof entry === 'string' ? entry : entry.action;
      var label  = typeof entry === 'string' ? (action.charAt(0).toUpperCase() + action.slice(1)) : entry.label;
      html += '<div class="ctx-item" data-action="' + escapeHtml(action) + '" '
        + 'style="padding:' + itemPadding + ';cursor:pointer;font-size:' + itemFontSize + ';">'
        + escapeHtml(label) + '</div>';
    });
    return html;
  }

  function show(clientX, clientY, item, callbacks, options) {
    var menuEl = getMenuEl(options);
    if (!menuEl) return;
    var isMobile = !!(options && options.isMobile);
    menuEl.innerHTML = buildMenuHtml(item, isMobile, options && options.actions);
    var doc = getDoc(options);
    var winW = (options && options.winW) || (doc && doc.documentElement && doc.documentElement.clientWidth) || 1024;
    var winH = (options && options.winH) || (doc && doc.documentElement && doc.documentElement.clientHeight) || 768;
    var menuW = (options && options.menuW) || (isMobile ? 200 : 140);
    var menuH = (options && options.menuH) || (isMobile ? 160 : 110);
    var x, y;
    if (isMobile) {
      // Center horizontally on mobile
      x = Math.max(0, Math.floor((winW - menuW) / 2));
      // Position near touch point but keep in viewport
      y = (clientY + menuH > winH) ? clientY - menuH : clientY;
      if (y < 0) y = 0;
    } else {
      x = (clientX + menuW > winW) ? clientX - menuW : clientX;
      y = (clientY + menuH > winH) ? clientY - menuH : clientY;
    }
    menuEl.style.left = x + 'px';
    menuEl.style.top = y + 'px';
    menuEl.style.display = 'block';
    menuEl._ctxCallbacks = callbacks || {};
    menuEl._ctxItem = item;
  }

  function hide(options) {
    var menuEl = getMenuEl(options);
    if (!menuEl) return;
    menuEl.style.display = 'none';
    menuEl._ctxCallbacks = null;
    menuEl._ctxItem = null;
  }

  function handleMenuClick(e, options) {
    var menuEl = getMenuEl(options);
    if (!menuEl) return;
    var target = e && e.target;
    var action = target && target.getAttribute && target.getAttribute('data-action');
    if (!action) return;
    var callbacks = menuEl._ctxCallbacks || {};
    var item = menuEl._ctxItem;
    if (callbacks[action]) callbacks[action](item);
    hide(options);
  }

  function init(options) {
    var doc = getDoc(options);
    if (!doc) return null;
    var existing = doc.getElementById(MENU_ID);
    if (existing) return existing;
    var el = doc.createElement('div');
    el.id = MENU_ID;
    el.style.cssText = 'position:fixed;z-index:10000;background:rgb(15 23 42);border:1px solid rgb(71 85 105);'
      + 'border-radius:4px;padding:2px 0;min-width:130px;display:none;font-size:13px;'
      + 'color:rgb(203 213 225);box-shadow:0 4px 12px rgba(0,0,0,0.5);';
    el.addEventListener('click', function (e) {
      handleMenuClick(e, options);
    });
    doc.body.appendChild(el);
    return el;
  }

  function _openMenu(e, slotEl, item, options) {
    e.preventDefault();
    var doc = getDoc(options);
    if (!doc) return;
    var callbacks = {};
    var actionList = (options && options.actions) || ACTIONS;
    actionList.forEach(function(entry) {
      var action = typeof entry === 'string' ? entry : entry.action;
      var camel = 'on' + action.charAt(0).toUpperCase() + action.slice(1);
      var fn = (options && options[action]) || (options && options[camel]);
      if (fn) callbacks[action] = (function(f) { return function() { f(item); }; })(fn);
    });
    show(e.clientX || 0, e.clientY || 0, item, callbacks, options);

    // Dismiss on outside click
    var dismissFn = function (ev) {
      var menuEl = getMenuEl(options);
      if (menuEl && menuEl.contains && menuEl.contains(ev.target)) return;
      hide(options);
      doc.removeEventListener('click', dismissFn);
    };
    setTimeout(function() { doc.addEventListener('click', dismissFn); }, 0);

    // Dismiss on Escape key
    var keydownFn = function (ev) {
      if (ev.key === 'Escape') {
        hide(options);
        doc.removeEventListener('keydown', keydownFn);
        doc.removeEventListener('click', dismissFn);
      }
    };
    doc.addEventListener('keydown', keydownFn);
  }

  function attachContextMenu(slotEl, item, options) {
    if (!slotEl || !item || !item.name) return;
    // Left-click opens menu
    slotEl.addEventListener('click', function (e) {
      e.stopPropagation();
      _openMenu(e, slotEl, item, options);
    });
    // Right-click also opens menu
    slotEl.addEventListener('contextmenu', function (e) {
      _openMenu(e, slotEl, item, options);
    });
  }

  function attachLongPress(slotEl, item, options) {
    if (!slotEl || !item || !item.name) return;
    var timer = null;

    slotEl.addEventListener('touchstart', function (e) {
      var touch = e.touches && e.touches[0];
      var clientX = touch ? touch.clientX : 0;
      var clientY = touch ? touch.clientY : 0;
      var delay = (options && options.longPressDelay !== undefined) ? options.longPressDelay : LONG_PRESS_DELAY;
      timer = setTimeout(function () {
        timer = null;
        var doc = getDoc(options);
        if (!doc) return;
        var callbacks = {};
        var actionList = (options && options.actions) || ACTIONS;
        actionList.forEach(function(entry) {
          var action = typeof entry === 'string' ? entry : entry.action;
          var camel = 'on' + action.charAt(0).toUpperCase() + action.slice(1);
          var fn = (options && options[action]) || (options && options[camel]);
          if (fn) callbacks[action] = (function(f) { return function() { f(item); }; })(fn);
        });
        var mobileOptions = {};
        for (var k in options) { if (options.hasOwnProperty(k)) mobileOptions[k] = options[k]; }
        mobileOptions.isMobile = true;
        show(clientX, clientY, item, callbacks, mobileOptions);

        // Dismiss on outside touch
        var dismissFn = function (ev) {
          var menuEl = getMenuEl(options);
          if (menuEl && menuEl.contains && menuEl.contains(ev.target)) return;
          hide(options);
          doc.removeEventListener('touchstart', dismissFn);
        };
        doc.addEventListener('touchstart', dismissFn);
      }, delay);
    });

    var cancelTimer = function () {
      if (timer !== null) {
        clearTimeout(timer);
        timer = null;
      }
    };

    slotEl.addEventListener('touchend', cancelTimer);
    slotEl.addEventListener('touchmove', cancelTimer);
  }

  return {
    MENU_ID: MENU_ID,
    ACTIONS: ACTIONS,
    LONG_PRESS_DELAY: LONG_PRESS_DELAY,
    escapeHtml: escapeHtml,
    buildMenuHtml: buildMenuHtml,
    init: init,
    show: show,
    hide: hide,
    handleMenuClick: handleMenuClick,
    attachContextMenu: attachContextMenu,
    attachLongPress: attachLongPress
  };
})();

if (typeof module !== 'undefined' && module.exports) {
  module.exports = InventoryContextMenu;
}
