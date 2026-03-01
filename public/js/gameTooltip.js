'use strict';

var GameTooltip = (function () {
  var TOOLTIP_ID = 'game-tooltip';

  function escapeHtml(str) {
    return String(str)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }

  // Builds safe text content for the tooltip (escapes HTML)
  function buildHtml(content) {
    if (content === null || content === undefined || content === '') return '';
    return escapeHtml(String(content));
  }

  // Positions tooltip near cursor with viewport-edge awareness
  function positionTooltip(tooltipEl, clientX, clientY, winW, winH) {
    var x = clientX + 14;
    var y = clientY + 14;
    var ttW = (tooltipEl && tooltipEl.offsetWidth) || 200;
    var ttH = (tooltipEl && tooltipEl.offsetHeight) || 30;
    if (x + ttW > winW) x = clientX - ttW - 8;
    if (y + ttH > winH) y = clientY - ttH - 8;
    if (tooltipEl) {
      tooltipEl.style.left = x + 'px';
      tooltipEl.style.top = y + 'px';
    }
    return { x: x, y: y };
  }

  function getDoc(options) {
    return (options && options.document) || (typeof document !== 'undefined' ? document : null);
  }

  function getTooltipEl(options) {
    if (options && options.tooltipEl) return options.tooltipEl;
    var doc = getDoc(options);
    if (!doc) return null;
    return doc.getElementById(TOOLTIP_ID);
  }

  // Shows tooltip with text content at the given cursor position
  function show(content, clientX, clientY, options) {
    var tooltipEl = getTooltipEl(options);
    if (!tooltipEl) return false;
    var html = buildHtml(content);
    if (!html) return false;
    tooltipEl.innerHTML = html;
    var doc = getDoc(options);
    var winW = (options && options.winW != null) ? options.winW
      : ((doc && doc.documentElement) ? doc.documentElement.clientWidth : 1920);
    var winH = (options && options.winH != null) ? options.winH
      : ((doc && doc.documentElement) ? doc.documentElement.clientHeight : 1080);
    positionTooltip(tooltipEl, clientX || 0, clientY || 0, winW, winH);
    tooltipEl.style.display = 'block';
    return true;
  }

  // Hides the tooltip
  function hide(options) {
    var tooltipEl = getTooltipEl(options);
    if (!tooltipEl) return false;
    tooltipEl.style.display = 'none';
    return true;
  }

  // Attaches mouseenter/mousemove/mouseleave tooltip behaviour to an element.
  // content: string or function(el) -> string
  function attachTooltip(el, content, options) {
    if (!el) return;

    el.addEventListener('mouseenter', function (e) {
      var text = (typeof content === 'function') ? content(el) : content;
      show(text, e.clientX, e.clientY, options);
    });

    el.addEventListener('mousemove', function (e) {
      var tooltipEl = getTooltipEl(options);
      if (!tooltipEl || tooltipEl.style.display === 'none') return;
      var doc = getDoc(options);
      var winW = (options && options.winW != null) ? options.winW
        : ((doc && doc.documentElement) ? doc.documentElement.clientWidth : 1920);
      var winH = (options && options.winH != null) ? options.winH
        : ((doc && doc.documentElement) ? doc.documentElement.clientHeight : 1080);
      positionTooltip(tooltipEl, e.clientX, e.clientY, winW, winH);
    });

    el.addEventListener('mouseleave', function () {
      hide(options);
    });
  }

  // Finds nearest ancestor with data-tooltip attribute (or the element itself)
  function _findTooltipAncestor(target) {
    var el = target;
    while (el && el.getAttribute) {
      var tip = el.getAttribute('data-tooltip');
      if (tip != null) return { el: el, tip: tip };
      el = el.parentElement;
    }
    return null;
  }

  // Creates the tooltip DOM element and sets up data-tooltip delegation on document.
  // Elements with a data-tooltip attribute automatically get tooltip behaviour.
  function init(options) {
    var doc = getDoc(options);
    if (!doc) return null;
    var existing = doc.getElementById(TOOLTIP_ID);
    if (existing) return existing;

    var el = doc.createElement('div');
    el.id = TOOLTIP_ID;
    el.style.cssText = 'position:fixed;z-index:9990;background:rgb(15 23 42);border:1px solid rgb(71 85 105);'
      + 'border-radius:4px;padding:5px 9px;max-width:240px;pointer-events:none;display:none;'
      + 'font-size:11px;color:rgb(203 213 225);box-shadow:0 4px 12px rgba(0,0,0,0.5);line-height:1.4;'
      + 'white-space:nowrap;overflow:hidden;text-overflow:ellipsis;';

    var sharedOpts = { tooltipEl: el, document: doc,
      winW: options && options.winW, winH: options && options.winH };

    // data-tooltip delegation via document mouseover/mouseout
    doc.addEventListener('mouseover', function (e) {
      var found = _findTooltipAncestor(e.target);
      if (found) {
        show(found.tip, e.clientX, e.clientY, sharedOpts);
      }
    });

    doc.addEventListener('mouseout', function (e) {
      var srcFound = _findTooltipAncestor(e.target);
      if (!srcFound) return; // source had no data-tooltip, not our concern

      var relFound = _findTooltipAncestor(e.relatedTarget);
      if (!relFound) {
        hide(sharedOpts);
      }
    });

    doc.body.appendChild(el);
    return el;
  }

  return {
    TOOLTIP_ID: TOOLTIP_ID,
    escapeHtml: escapeHtml,
    buildHtml: buildHtml,
    positionTooltip: positionTooltip,
    init: init,
    show: show,
    hide: hide,
    attachTooltip: attachTooltip
  };
})();

if (typeof module !== 'undefined' && module.exports) {
  module.exports = GameTooltip;
}
