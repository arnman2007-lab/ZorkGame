'use strict';

var CombatSkillMenu = (function () {
  var CONTAINER_ID = 'combat-skill-menu';

  // _escapeHtml: XSS-safe string escaping
  function _escapeHtml(str) {
    if (typeof str !== 'string') return '';
    return str
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }

  // buildSkillHtml: returns HTML string for a single skill row
  // skill: { id, name, description, manaCost, canUse }
  function buildSkillHtml(skill) {
    var s = skill || {};
    var id          = s.id          != null ? String(s.id) : '';
    var name        = s.name        != null ? String(s.name) : 'Unknown Skill';
    var description = s.description != null ? String(s.description) : '';
    var manaCost    = s.manaCost    != null ? Number(s.manaCost) : null;
    var canUse      = s.canUse !== false;

    var btnColor  = canUse ? 'rgb(168 85 247)' : 'rgb(71 85 105)';
    var btnCursor = canUse ? 'pointer' : 'not-allowed';
    var btnOpacity = canUse ? '1' : '0.45';
    var rowOpacity = canUse ? '1' : '0.6';

    var costHtml = (manaCost !== null)
      ? '<span style="color:rgb(96 165 250);font-size:11px;margin-left:4px;">(' + manaCost + ' MP)</span>'
      : '';

    var descHtml = description
      ? '<div style="color:rgb(148 163 184);font-size:11px;margin-top:2px;">' + _escapeHtml(description) + '</div>'
      : '';

    var idAttr = id ? ' data-skill-id="' + _escapeHtml(id) + '"' : '';

    return '<div class="combat-skill-row" style="'
      + 'display:flex;align-items:center;justify-content:space-between;'
      + 'padding:6px 8px;border-radius:4px;'
      + 'background:rgba(15,23,42,0.6);'
      + 'border:1px solid rgba(71,85,105,0.5);'
      + 'opacity:' + rowOpacity + ';'
      + '">'
      + '<div style="flex:1;min-width:0;">'
      + '<div style="display:flex;align-items:center;">'
      + '<span style="color:rgb(226 232 240);font-size:13px;font-weight:600;">'
      + _escapeHtml(name)
      + '</span>'
      + costHtml
      + '</div>'
      + descHtml
      + '</div>'
      + '<button data-action="use-skill"' + idAttr
      + (canUse ? '' : ' disabled')
      + ' style="'
      + 'margin-left:10px;'
      + 'padding:4px 12px;'
      + 'border:1px solid ' + btnColor + ';'
      + 'border-radius:4px;'
      + 'background:rgba(15,23,42,0.9);'
      + 'color:' + btnColor + ';'
      + 'font-size:11px;font-weight:700;'
      + 'letter-spacing:0.06em;text-transform:uppercase;'
      + 'cursor:' + btnCursor + ';'
      + 'opacity:' + btnOpacity + ';'
      + '">Use</button>'
      + '</div>';
  }

  // buildHtml: returns full HTML string for the skill menu
  // skills: array of { id, name, description, manaCost, canUse }
  function buildHtml(skills) {
    var list = Array.isArray(skills) ? skills : [];

    var rowsHtml = '';
    if (list.length === 0) {
      rowsHtml = '<div style="color:rgb(148 163 184);font-size:12px;text-align:center;padding:8px 0;">'
        + 'No skills available'
        + '</div>';
    } else {
      for (var i = 0; i < list.length; i++) {
        if (i > 0) rowsHtml += '<div style="height:4px;"></div>';
        rowsHtml += buildSkillHtml(list[i]);
      }
    }

    return '<div id="' + CONTAINER_ID + '-inner" style="'
      + 'min-width:260px;max-width:340px;'
      + '">'
      + '<div style="'
      + 'display:flex;align-items:center;justify-content:space-between;'
      + 'margin-bottom:8px;'
      + '">'
      + '<span style="color:rgb(168 85 247);font-size:12px;font-weight:700;letter-spacing:0.08em;text-transform:uppercase;">'
      + 'Select a Skill'
      + '</span>'
      + '<button data-action="close-skill-menu" style="'
      + 'background:none;border:1px solid rgb(71 85 105);border-radius:4px;'
      + 'color:rgb(148 163 184);font-size:11px;font-weight:600;'
      + 'padding:2px 8px;cursor:pointer;letter-spacing:0.04em;text-transform:uppercase;'
      + '">Cancel</button>'
      + '</div>'
      + '<div class="combat-skill-list">'
      + rowsHtml
      + '</div>'
      + '</div>';
  }

  // _getEl: returns container DOM element
  function _getEl(options) {
    if (options && options.containerEl !== undefined) return options.containerEl;
    var doc = (options && options.document) || (typeof document !== 'undefined' ? document : null);
    if (!doc) return null;
    return doc.getElementById(CONTAINER_ID);
  }

  // init: creates container element and appends to body (hidden by default)
  // options: { document }
  // Returns the container element, or null if document unavailable.
  function init(options) {
    var doc = (options && options.document) || (typeof document !== 'undefined' ? document : null);
    if (!doc) return null;
    var existing = doc.getElementById(CONTAINER_ID);
    if (existing) return existing;

    var el = doc.createElement('div');
    el.id = CONTAINER_ID;
    el.style.cssText = 'display:none;position:fixed;bottom:90px;left:50%;transform:translateX(-50%);'
      + 'z-index:103;'
      + 'background:rgba(15,23,42,0.95);'
      + 'border:1px solid rgba(168,85,247,0.4);'
      + 'border-radius:6px;'
      + 'padding:10px 12px;'
      + 'box-shadow:0 4px 24px rgba(0,0,0,0.6);';
    doc.body.appendChild(el);
    return el;
  }

  // show: renders skill menu and makes container visible
  // skills: array of skill objects
  // options: { document, containerEl }
  function show(skills, options) {
    var el = _getEl(options);
    if (!el) return false;
    el.innerHTML = buildHtml(skills);
    el.style.display = 'block';
    return true;
  }

  // hide: hides the container and clears its contents
  // options: { document, containerEl }
  function hide(options) {
    var el = _getEl(options);
    if (!el) return false;
    el.style.display = 'none';
    el.innerHTML = '';
    return true;
  }

  // update: re-renders skill menu without toggling visibility
  // skills: array of skill objects
  // options: { document, containerEl }
  function update(skills, options) {
    var el = _getEl(options);
    if (!el) return false;
    el.innerHTML = buildHtml(skills);
    return true;
  }

  // isVisible: returns true when container is currently shown
  // options: { document, containerEl }
  function isVisible(options) {
    var el = _getEl(options);
    if (!el) return false;
    return el.style.display !== 'none' && el.style.display !== '';
  }

  return {
    CONTAINER_ID:   CONTAINER_ID,
    buildHtml:      buildHtml,
    buildSkillHtml: buildSkillHtml,
    _escapeHtml:    _escapeHtml,
    init:           init,
    show:           show,
    hide:           hide,
    update:         update,
    isVisible:      isVisible
  };
})();

if (typeof module !== 'undefined' && module.exports) {
  module.exports = CombatSkillMenu;
}
