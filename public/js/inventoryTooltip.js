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
    var html = '';

    if (item.imageFilename) {
      // Image + name/rarity side by side
      html += '<div style="display:flex;align-items:flex-start;gap:8px;margin-bottom:6px;">'
        + '<img src="/img/items/' + escapeHtml(item.imageFilename) + '" alt="" '
        + 'style="width:54px;height:54px;object-fit:cover;border-radius:3px;border:1px solid rgb(51 65 85);flex-shrink:0;">'
        + '<div>'
        + '<div style="font-weight:bold;color:' + nameColor + ';word-break:break-word;line-height:1.3;">' + escapeHtml(item.name) + '</div>';
      if (rc && item.rarity) {
        html += '<div style="font-size:10px;color:' + nameColor + ';font-style:italic;margin-top:2px;">' + escapeHtml(rc.getLabel(item.rarity)) + '</div>';
      }
      if (item.type) {
        html += '<div style="font-size:10px;color:rgb(100 116 139);margin-top:2px;text-transform:capitalize;">' + escapeHtml(item.type) + '</div>';
      }
      html += '</div></div>';
    } else {
      html += '<div style="font-weight:bold;color:' + nameColor + ';margin-bottom:4px;">' + escapeHtml(item.name) + '</div>';
      if (rc && item.rarity) {
        html += '<div style="font-size:10px;color:' + nameColor + ';margin-bottom:4px;font-style:italic;">' + escapeHtml(rc.getLabel(item.rarity)) + '</div>';
      }
    }

    if (item.description) {
      html += '<div style="margin-bottom:6px;color:rgb(148 163 184);font-size:11px;">' + escapeHtml(item.description) + '</div>';
    }
    if (item.stats && typeof item.stats === 'object') {
      var statLines = [];
      // Effects array (consumables) — show human-readable summary
      if (Array.isArray(item.stats.effects)) {
        item.stats.effects.forEach(function(eff) {
          if (!eff || !eff.type) return;
          var desc = '';
          if (eff.type === 'heal') {
            desc = eff.percent != null ? 'Heals ' + eff.percent + '% HP' : 'Heals ' + eff.value + ' HP';
          } else if (eff.type === 'mana_restore') {
            desc = 'Restores ' + eff.value + ' Mana';
          } else if (eff.type === 'buff' && eff.stat) {
            desc = '+' + eff.value + ' ' + eff.stat + (eff.duration ? ' (' + eff.duration + 's)' : '');
          }
          if (desc) statLines.push({ label: 'Effect', val: desc, color: 'rgb(134 239 172)' });
        });
      }
      // Flat numeric stats (damage, defense, stat bonuses)
      var SKIP = { effects: 1 };
      Object.keys(item.stats).forEach(function(k) {
        if (SKIP[k]) return;
        var val = item.stats[k];
        if (typeof val !== 'number') return; // skip nested objects/arrays
        var label = k.replace(/_/g, ' ');
        var sign = val > 0 ? '+' : '';
        statLines.push({ label: label, val: sign + val, color: 'rgb(167 243 208)' });
      });
      if (statLines.length > 0) {
        html += '<div style="border-top:1px solid rgb(51 65 85);padding-top:4px;">';
        statLines.forEach(function(line) {
          html += '<div><span style="color:rgb(148 163 184);">' + escapeHtml(line.label) + ':</span> '
            + '<span style="color:' + line.color + ';">' + escapeHtml(String(line.val)) + '</span></div>';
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
    el.style.cssText = 'position:fixed;z-index:9999;background:rgb(15 23 42);border:1px solid rgb(71 85 105);border-radius:4px;padding:8px 10px;max-width:260px;min-width:140px;pointer-events:none;display:none;font-size:12px;color:rgb(203 213 225);box-shadow:0 4px 12px rgba(0,0,0,0.5);line-height:1.4;';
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
