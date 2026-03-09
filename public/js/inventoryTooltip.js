var InventoryTooltip = (function () {
  var TOOLTIP_ID = 'inv-tooltip';

  var _rarityColor = (typeof ItemRarityColor !== 'undefined') ? ItemRarityColor : null;

  function _setRarityColor(rc) { _rarityColor = rc; }

  function escapeHtml(str) {
    return String(str)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }

  function buildTooltipHtml(item, options) {
    if (!item || !item.name) return '';
    var rc = (options && options.rarityColor) || _rarityColor;
    var nameColor = (rc && item.rarity) ? rc.getColor(item.rarity) : 'rgb(251 191 36)';
    var html = '<div style="font-weight:bold;color:' + nameColor + ';margin-bottom:4px;">' + escapeHtml(item.name) + '</div>';
    if (rc && item.rarity) {
      html += '<div style="font-size:10px;color:' + nameColor + ';margin-bottom:4px;font-style:italic;">' + escapeHtml(rc.getLabel(item.rarity)) + '</div>';
    }
    if (item.description) {
      html += '<div style="margin-bottom:6px;color:rgb(148 163 184);font-size:11px;">' + escapeHtml(item.description) + '</div>';
    }
    if (item.stats && typeof item.stats === 'object') {
      var entries = Object.keys(item.stats).map(function (k) { return [k, item.stats[k]]; });
      if (entries.length > 0) {
        html += '<div style="border-top:1px solid rgb(51 65 85);padding-top:4px;">';
        entries.forEach(function (entry) {
          var key = entry[0];
          var val = entry[1];
          var sign = typeof val === 'number' && val > 0 ? '+' : '';
          html += '<div><span style="color:rgb(148 163 184);">' + escapeHtml(String(key)) + ':</span> '
            + '<span style="color:rgb(167 243 208);">' + sign + escapeHtml(String(val)) + '</span></div>';
        });
        html += '</div>';
      }
    }
    if (item.quantity && item.quantity > 1) {
      html += '<div style="margin-top:4px;color:rgb(148 163 184);">Qty: ' + Number(item.quantity) + '</div>';
    }
    return html;
  }

  function positionTooltip(tooltipEl, clientX, clientY, winW, winH) {
    var x = clientX + 14;
    var y = clientY + 14;
    var ttW = tooltipEl.offsetWidth || 220;
    var ttH = tooltipEl.offsetHeight || 80;
    if (x + ttW > winW) x = clientX - ttW - 8;
    if (y + ttH > winH) y = clientY - ttH - 8;
    tooltipEl.style.left = x + 'px';
    tooltipEl.style.top = y + 'px';
  }

  function getTooltipEl(options) {
    if (options && options.tooltipEl) return options.tooltipEl;
    var doc = (options && options.document) || (typeof document !== 'undefined' ? document : null);
    if (!doc) return null;
    return doc.getElementById(TOOLTIP_ID);
  }

  function attachTooltip(slotEl, item, options) {
    if (!slotEl || !item || !item.name) return;
    var doc = (options && options.document) || (typeof document !== 'undefined' ? document : null);
    if (!doc) return;

    slotEl.addEventListener('mouseenter', function (e) {
      var tooltipEl = getTooltipEl(options);
      if (!tooltipEl) return;
      tooltipEl.innerHTML = buildTooltipHtml(item);
      tooltipEl.style.display = 'block';
      var winW = (options && options.winW) || doc.documentElement.clientWidth;
      var winH = (options && options.winH) || doc.documentElement.clientHeight;
      positionTooltip(tooltipEl, e.clientX, e.clientY, winW, winH);
    });

    slotEl.addEventListener('mousemove', function (e) {
      var tooltipEl = getTooltipEl(options);
      if (!tooltipEl || tooltipEl.style.display === 'none') return;
      var winW = (options && options.winW) || doc.documentElement.clientWidth;
      var winH = (options && options.winH) || doc.documentElement.clientHeight;
      positionTooltip(tooltipEl, e.clientX, e.clientY, winW, winH);
    });

    slotEl.addEventListener('mouseleave', function () {
      var tooltipEl = getTooltipEl(options);
      if (!tooltipEl) return;
      tooltipEl.style.display = 'none';
    });
  }

  function init(options) {
    var doc = (options && options.document) || (typeof document !== 'undefined' ? document : null);
    if (!doc) return null;
    var existing = doc.getElementById(TOOLTIP_ID);
    if (existing) return existing;
    var el = doc.createElement('div');
    el.id = TOOLTIP_ID;
    el.style.cssText = 'position:fixed;z-index:9999;background:rgb(15 23 42);border:1px solid rgb(71 85 105);border-radius:4px;padding:8px 10px;max-width:220px;pointer-events:none;display:none;font-size:12px;color:rgb(203 213 225);box-shadow:0 4px 12px rgba(0,0,0,0.5);line-height:1.4;';
    doc.body.appendChild(el);
    return el;
  }

  return {
    init: init,
    attachTooltip: attachTooltip,
    buildTooltipHtml: buildTooltipHtml,
    escapeHtml: escapeHtml,
    _setRarityColor: _setRarityColor
  };
})();

if (typeof module !== 'undefined' && module.exports) {
  module.exports = InventoryTooltip;
}
