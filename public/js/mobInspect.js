'use strict';

/**
 * MobInspect – floating panel shown when a player clicks a mob name.
 * Shows image placeholder, con-colored level, type, behavior, description.
 */
var MobInspect = (function () {
  var PANEL_ID = 'mob-inspect-panel';
  var _playerLevel = 1;

  // ── Con system ────────────────────────────────────────────────────────────
  // Returns { color, label } based on mob level relative to player level.
  // Color scale mirrors the classic EQ/EverQuest con system.
  function getCon(mobLevel, playerLevel) {
    var diff = mobLevel - playerLevel;
    if (diff >= 10) return { color: '#a855f7', label: 'Impossible' };  // purple
    if (diff >= 6)  return { color: '#ef4444', label: 'Dangerous' };   // red
    if (diff >= 3)  return { color: '#f97316', label: 'Hard' };        // orange
    if (diff >= 1)  return { color: '#eab308', label: 'Tougher' };     // yellow
    if (diff === 0) return { color: '#f8fafc', label: 'Even' };        // white
    if (diff >= -3) return { color: '#60a5fa', label: 'Easy' };        // blue
    if (diff >= -6) return { color: '#4ade80', label: 'Trivial' };     // green
    return { color: '#94a3b8', label: 'No XP' };                       // gray
  }

  // ── DOM helpers ───────────────────────────────────────────────────────────
  function getPanel() { return document.getElementById(PANEL_ID); }

  function removePanel() {
    var el = getPanel();
    if (el) el.parentNode.removeChild(el);
  }

  // ── Public ────────────────────────────────────────────────────────────────

  function setPlayerLevel(level) {
    _playerLevel = parseInt(level, 10) || 1;
  }

  // mob: { id, name, mob_type, level, max_health, behavior, description }
  function open(mob, anchorEl) {
    removePanel();

    var level = parseInt(mob.level, 10) || 1;
    var con   = getCon(level, _playerLevel);

    var panel = document.createElement('div');
    panel.id = PANEL_ID;
    panel.style.cssText = [
      'position:fixed',
      'z-index:9000',
      'background:rgb(15 23 42)',
      'border:1px solid rgb(71 85 105)',
      'border-radius:8px',
      'min-width:260px',
      'max-width:320px',
      'box-shadow:0 8px 28px rgba(0,0,0,0.7)',
      'font-family:inherit',
      'overflow:hidden'
    ].join(';');

    // ── Image placeholder ──
    var imgBox = document.createElement('div');
    imgBox.style.cssText = [
      'width:100%',
      'height:280px',
      'background:rgb(30 41 59)',
      'display:flex',
      'align-items:center',
      'justify-content:center',
      'flex-direction:column',
      'gap:6px',
      'border-bottom:1px solid rgb(51 65 85)'
    ].join(';');

    if (mob.image_url) {
      var img = document.createElement('img');
      img.src = mob.image_url;
      img.alt = mob.name;
      img.style.cssText = 'width:100%;height:100%;object-fit:contain;';
      imgBox.appendChild(img);
    } else {
      var typeIcon = document.createElement('div');
      typeIcon.style.cssText = 'font-size:40px;line-height:1;';
      var iconMap = {
        animal:    '🐺', monster: '👹', undead:   '💀',
        elemental: '🔥', humanoid:'⚔️',  demon:    '😈',
        construct: '🤖', boss:    '💀'
      };
      typeIcon.textContent = iconMap[mob.mob_type] || '👹';

      var typeLabel = document.createElement('div');
      typeLabel.style.cssText = 'color:rgb(100 116 139);font-size:11px;text-transform:uppercase;letter-spacing:0.05em;';
      typeLabel.textContent = (mob.mob_type || 'monster') + ' — no image set';

      imgBox.appendChild(typeIcon);
      imgBox.appendChild(typeLabel);
    }

    // ── Body ──
    var body = document.createElement('div');
    body.style.cssText = 'padding:10px 12px 12px;';

    // Name + con badge row
    var nameRow = document.createElement('div');
    nameRow.style.cssText = 'display:flex;align-items:center;justify-content:space-between;margin-bottom:8px;';

    var nameEl = document.createElement('div');
    nameEl.style.cssText = 'font-weight:bold;font-size:14px;color:rgb(248 250 252);';
    nameEl.textContent = mob.name;

    var badge = document.createElement('div');
    badge.style.cssText = [
      'display:flex',
      'align-items:center',
      'gap:4px',
      'padding:2px 8px',
      'border-radius:4px',
      'font-size:11px',
      'font-weight:bold',
      'border:1px solid ' + con.color,
      'color:' + con.color
    ].join(';');
    badge.title = 'Con: difficulty relative to your level';
    badge.textContent = 'Lvl ' + level + ' — ' + con.label;

    nameRow.appendChild(nameEl);
    nameRow.appendChild(badge);

    // Stats row
    var statsRow = document.createElement('div');
    statsRow.style.cssText = 'display:flex;gap:12px;margin-bottom:8px;';

    function stat(label, value) {
      var d = document.createElement('div');
      d.style.cssText = 'font-size:11px;';
      d.innerHTML = '<span style="color:rgb(100 116 139);">' + label + ':</span> '
        + '<span style="color:rgb(203 213 225);">' + value + '</span>';
      return d;
    }

    var behaviorColors = { aggressive: '#ef4444', defensive: '#eab308', passive: '#4ade80' };
    var bColor = behaviorColors[mob.behavior] || '#94a3b8';
    var behaviorEl = document.createElement('div');
    behaviorEl.style.cssText = 'font-size:11px;';
    behaviorEl.innerHTML = '<span style="color:rgb(100 116 139);">Behavior:</span> '
      + '<span style="color:' + bColor + ';">' + (mob.behavior || 'aggressive') + '</span>';

    statsRow.appendChild(stat('HP', mob.max_health || '?'));
    statsRow.appendChild(behaviorEl);

    // Description
    var desc = document.createElement('div');
    desc.style.cssText = 'color:rgb(148 163 184);font-size:11px;font-style:italic;'
      + 'border-top:1px solid rgb(30 41 59);padding-top:8px;margin-top:4px;';
    desc.textContent = mob.description || 'A creature lurking nearby.';

    body.appendChild(nameRow);
    body.appendChild(statsRow);
    body.appendChild(desc);

    // ── Buttons row ──
    var btnRow = document.createElement('div');
    btnRow.style.cssText = 'display:flex;gap:8px;padding:0 12px 12px;';

    var attackBtn = document.createElement('button');
    attackBtn.style.cssText = [
      'flex:1',
      'padding:5px',
      'background:rgb(127 29 29)',
      'border:1px solid rgb(239 68 68)',
      'border-radius:4px',
      'color:rgb(252 165 165)',
      'font-size:11px',
      'font-weight:bold',
      'cursor:pointer',
      'text-transform:uppercase',
      'letter-spacing:0.05em'
    ].join(';');
    attackBtn.textContent = 'Attack';
    attackBtn.onclick = function() {
      removePanel();
      document.dispatchEvent(new CustomEvent('mobAttack', { detail: { mobId: mob.id } }));
    };

    var closeBtn = document.createElement('button');
    closeBtn.style.cssText = [
      'flex:1',
      'padding:5px',
      'background:rgb(51 65 85)',
      'border:none',
      'border-radius:4px',
      'color:rgb(148 163 184)',
      'font-size:11px',
      'cursor:pointer'
    ].join(';');
    closeBtn.textContent = 'Close';
    closeBtn.onclick = removePanel;

    btnRow.appendChild(attackBtn);
    btnRow.appendChild(closeBtn);

    panel.appendChild(imgBox);
    panel.appendChild(body);
    panel.appendChild(btnRow);
    document.body.appendChild(panel);

    // ── Position near anchor ──
    _positionNear(panel, anchorEl);

    // Close on outside click
    setTimeout(function () {
      document.addEventListener('mousedown', _outsideClick);
    }, 0);
  }

  function _positionNear(panel, anchor) {
    var rect = anchor ? anchor.getBoundingClientRect() : null;
    var pw = panel.offsetWidth  || 280;
    var ph = panel.offsetHeight || 280;
    var vw = window.innerWidth;
    var vh = window.innerHeight;

    var left, top;
    if (rect) {
      left = rect.right + 8;
      top  = rect.top;
      if (left + pw > vw - 8) left = rect.left - pw - 8;
      if (top  + ph > vh - 8) top  = vh - ph - 8;
    } else {
      left = Math.round((vw - pw) / 2);
      top  = Math.round((vh - ph) / 3);
    }
    panel.style.left = Math.max(4, left) + 'px';
    panel.style.top  = Math.max(4, top)  + 'px';
  }

  function _outsideClick(e) {
    var panel = getPanel();
    if (panel && !panel.contains(e.target)) {
      removePanel();
      document.removeEventListener('mousedown', _outsideClick);
    }
  }

  function close() {
    removePanel();
    document.removeEventListener('mousedown', _outsideClick);
  }

  return { open: open, close: close, setPlayerLevel: setPlayerLevel };
})();
