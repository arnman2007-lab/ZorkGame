'use strict';

var InventoryWeightIndicator = (function () {
  var DEFAULT_MAX_WEIGHT = 100.0;
  var WRAP_ID  = 'inv-weight-indicator';
  var TEXT_ID  = 'inv-weight-text';
  var BAR_ID   = 'inv-weight-bar';

  // sanitizeMax: returns a positive max weight, falling back to DEFAULT_MAX_WEIGHT
  function sanitizeMax(max) {
    return (typeof max === 'number' && max > 0) ? max : DEFAULT_MAX_WEIGHT;
  }

  // sanitizeCurrent: returns a non-negative current weight, falling back to 0
  function sanitizeCurrent(current) {
    return (typeof current === 'number' && current >= 0) ? Math.round(current * 100) / 100 : 0;
  }

  // calcWeight: sum weight * quantity for all items; returns rounded total
  function calcWeight(items) {
    if (!Array.isArray(items)) return 0;
    var total = 0;
    for (var i = 0; i < items.length; i++) {
      var item = items[i];
      if (!item) continue;
      var w = (typeof item.weight === 'number' && item.weight > 0) ? item.weight : 0;
      var q = (typeof item.quantity === 'number') ? (item.quantity >= 0 ? item.quantity : 0) : 1;
      total += w * q;
    }
    return Math.round(total * 100) / 100;
  }

  // calcPercent: returns 0-100+ usage percentage (2 decimal places)
  function calcPercent(current, max) {
    var m = sanitizeMax(max);
    var c = sanitizeCurrent(current);
    return Math.round((c / m) * 10000) / 100;
  }

  // getBarColor: returns CSS color for the bar/text based on percent used
  // green  < 75%, yellow 75-99%, red >= 100%
  function getBarColor(percent) {
    if (percent >= 100) return 'rgb(239 68 68)';   // red-500
    if (percent >= 75)  return 'rgb(234 179 8)';   // yellow-500
    return 'rgb(34 197 94)';                        // green-500
  }

  // buildHtml: returns full HTML string for the weight indicator element
  function buildHtml(current, max) {
    var m = sanitizeMax(max);
    var c = sanitizeCurrent(current);
    var pct = calcPercent(c, m);
    var barPct = Math.min(pct, 100);
    var color = getBarColor(pct);
    var overLabel = pct > 100 ? ' OVER' : '';
    return '<div id="' + WRAP_ID + '">'
      + '<div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:2px;">'
      + '<span style="font-size:10px;color:rgb(148 163 184);">Weight</span>'
      + '<span id="' + TEXT_ID + '" style="font-size:10px;color:' + color + ';">'
      + c + ' / ' + m + overLabel
      + '</span>'
      + '</div>'
      + '<div style="height:4px;background:rgb(51 65 85);border-radius:2px;overflow:hidden;">'
      + '<div id="' + BAR_ID + '" style="height:100%;width:' + barPct + '%;background:' + color + ';border-radius:2px;transition:width 0.2s,background 0.2s;"></div>'
      + '</div>'
      + '</div>';
  }

  // render: sets containerEl.innerHTML to a fresh weight indicator
  function render(containerEl, current, max) {
    if (!containerEl) return;
    containerEl.innerHTML = buildHtml(current, max);
  }

  // update: updates the text and bar of an already-rendered indicator in-place
  // options: { document } override for testing
  function update(current, max, options) {
    var doc = (options && options.document) || (typeof document !== 'undefined' ? document : null);
    if (!doc) return false;
    var textEl = (options && options.textEl) || doc.getElementById(TEXT_ID);
    var barEl  = (options && options.barEl)  || doc.getElementById(BAR_ID);
    if (!textEl || !barEl) return false;
    var m = sanitizeMax(max);
    var c = sanitizeCurrent(current);
    var pct = calcPercent(c, m);
    var barPct = Math.min(pct, 100);
    var color = getBarColor(pct);
    var overLabel = pct > 100 ? ' OVER' : '';
    textEl.textContent = c + ' / ' + m + overLabel;
    textEl.style.color = color;
    barEl.style.width = barPct + '%';
    barEl.style.background = color;
    return true;
  }

  // init: render the weight indicator into options.containerEl
  // options: { containerEl, document, current, max }
  // Returns the containerEl or null on failure.
  function init(options) {
    if (!options || !options.containerEl) return null;
    var doc = (options.document) || (typeof document !== 'undefined' ? document : null);
    if (!doc) return null;
    var c = (typeof options.current === 'number') ? options.current : 0;
    var m = (typeof options.max === 'number' && options.max > 0) ? options.max : DEFAULT_MAX_WEIGHT;
    render(options.containerEl, c, m);
    return options.containerEl;
  }

  return {
    DEFAULT_MAX_WEIGHT: DEFAULT_MAX_WEIGHT,
    WRAP_ID:  WRAP_ID,
    TEXT_ID:  TEXT_ID,
    BAR_ID:   BAR_ID,
    calcWeight:   calcWeight,
    calcPercent:  calcPercent,
    getBarColor:  getBarColor,
    buildHtml:    buildHtml,
    render:       render,
    update:       update,
    init:         init
  };
})();

if (typeof module !== 'undefined' && module.exports) {
  module.exports = InventoryWeightIndicator;
}
