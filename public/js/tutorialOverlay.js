'use strict';

/**
 * TutorialOverlay - guided overlay tooltips for new players.
 *
 * Highlights individual UI elements with a spotlight and shows a tooltip panel
 * with a title, description, step counter, and Next / Skip buttons.
 *
 * Usage (after game loads):
 *   TutorialOverlay.autoStart();   // shows tutorial if not yet completed
 *   TutorialOverlay.reset();       // clear completion flag (admin / testing)
 */
var TutorialOverlay = (function () {
  var STORAGE_KEY = 'tutorial_overlay_done';
  var OVERLAY_ID = 'tutorial-overlay';
  var SPOTLIGHT_ID = 'tutorial-spotlight';
  var TOOLTIP_ID = 'tutorial-tooltip';
  var START_PROMPT_ID = 'tutorial-start-prompt';

  /** Tutorial steps — each targets a DOM element by ID */
  var STEPS = [
    {
      targetId: 'game-header',
      title: 'Your Character',
      text: 'This header shows your character name, level, and vital stats. '
        + 'The HP bar (red) tracks health, MP bar (blue) tracks mana, and '
        + 'EXP bar (amber) tracks progress to the next level.'
    },
    {
      targetId: 'game-main',
      title: 'Location Display',
      text: 'This is your main view — location title, description, visible '
        + 'items, NPCs, other players, and available exits. '
        + 'Type "look" at any time to refresh it.'
    },
    {
      targetId: 'location-exits',
      title: 'Available Exits',
      text: 'Exits show which directions you can move. Click a direction '
        + 'button or type it as a command (e.g. "n" for north, "sw" for '
        + 'south-west). Explore every path to discover new areas!'
    },
    {
      targetId: 'location-actions',
      title: 'Room Actions',
      text: '"Look" describes the room, "Search" reveals hidden items, '
        + 'and "Rest" recovers health and mana while out of combat. '
        + 'You can also type these commands directly.'
    },
    {
      targetId: 'game-input-area',
      title: 'Command Input',
      text: 'Type commands here to interact with the world. '
        + 'Try: "look", "inventory", "take sword", "attack goblin", '
        + 'or "say Hello!". Press Enter or click Send to execute.'
    },
    {
      targetId: 'game-sidebar',
      title: 'Inventory & Stats',
      text: 'Your inventory, equipment slots, character stats, status '
        + 'effects, and currency live here. Click items to use, '
        + 'equip, drop, or examine them.'
    },
    {
      targetId: 'game-chat',
      title: 'Chat',
      text: 'Communicate with other players. Switch tabs for Local '
        + '(nearby), Party, Guild, or Whisper channels. '
        + 'Commands: "say <msg>", "shout <msg>", "whisper <player> <msg>".'
    },
    {
      targetId: 'game-minimap',
      title: 'Minimap',
      text: 'Shows your position and explored areas. Click a tile to '
        + 'navigate there. Use pinch-to-zoom on mobile or the zoom '
        + 'controls to adjust the view level.'
    }
  ];

  var _step = 0;
  var _active = false;
  var _overlayEl = null;
  var _spotlightEl = null;
  var _tooltipEl = null;
  var _startPromptEl = null;
  var _doc = null;

  // ------------------------------------------------------------------
  // Helpers
  // ------------------------------------------------------------------

  function _getDoc(options) {
    return (options && options.document)
      || (typeof document !== 'undefined' ? document : null);
  }

  function _esc(str) {
    return String(str)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }

  function _isDone() {
    try { return !!localStorage.getItem(STORAGE_KEY); } catch (e) { return false; }
  }

  function _markDone() {
    try { localStorage.setItem(STORAGE_KEY, '1'); } catch (e) {}
  }

  function _clearDone() {
    try { localStorage.removeItem(STORAGE_KEY); } catch (e) {}
  }

  // ------------------------------------------------------------------
  // DOM positioning
  // ------------------------------------------------------------------

  function _positionSpotlight(targetEl) {
    if (!_spotlightEl || !targetEl) return;
    var rect = targetEl.getBoundingClientRect();
    var pad = 6;
    _spotlightEl.style.top = (rect.top - pad) + 'px';
    _spotlightEl.style.left = (rect.left - pad) + 'px';
    _spotlightEl.style.width = (rect.width + pad * 2) + 'px';
    _spotlightEl.style.height = (rect.height + pad * 2) + 'px';
  }

  function _positionTooltip(targetEl) {
    if (!_tooltipEl || !targetEl) return;
    var rect = targetEl.getBoundingClientRect();
    var winW = _doc.documentElement.clientWidth;
    var winH = _doc.documentElement.clientHeight;
    var ttW = 280;
    var ttH = _tooltipEl.offsetHeight || 180;
    var GAP = 12;
    var left, top;

    // Prefer right of element, fall back to left, then centre
    if (rect.right + GAP + ttW <= winW) {
      left = rect.right + GAP;
    } else if (rect.left - GAP - ttW >= 0) {
      left = rect.left - GAP - ttW;
    } else {
      left = Math.max(8, Math.min(winW - ttW - 8, (winW - ttW) / 2));
    }

    // Prefer below element, fall back to above, then centre
    if (rect.bottom + GAP + ttH <= winH) {
      top = rect.bottom + GAP;
    } else if (rect.top - GAP - ttH >= 0) {
      top = rect.top - GAP - ttH;
    } else {
      top = Math.max(8, Math.min(winH - ttH - 8, (winH - ttH) / 2));
    }

    _tooltipEl.style.left = left + 'px';
    _tooltipEl.style.top = top + 'px';
    _tooltipEl.style.width = ttW + 'px';
  }

  // ------------------------------------------------------------------
  // Tooltip HTML builder
  // ------------------------------------------------------------------

  function _buildTooltipHtml(step, stepIndex, total) {
    var isLast = stepIndex >= total - 1;
    var nextLabel = isLast ? 'Finish' : 'Next';
    var nextStyle = isLast
      ? 'background:#15803d;border:1px solid #166534;color:#fff;'
      : 'background:#d97706;border:1px solid #b45309;color:#fff;';

    return '<div style="font-size:10px;color:#64748b;margin-bottom:6px;'
      + 'text-transform:uppercase;letter-spacing:.07em;">'
      + 'Tutorial \u2014 Step ' + (stepIndex + 1) + ' of ' + total
      + '</div>'
      + '<div style="font-size:14px;font-weight:700;color:#f1f5f9;margin-bottom:8px;">'
      + _esc(step.title)
      + '</div>'
      + '<div style="font-size:12px;color:#cbd5e1;line-height:1.55;margin-bottom:14px;">'
      + _esc(step.text)
      + '</div>'
      + '<div style="display:flex;gap:8px;justify-content:flex-end;">'
      + '<button id="tutorial-skip-btn" style="background:#1e293b;border:1px solid #475569;'
      + 'color:#94a3b8;font-size:11px;padding:5px 12px;border-radius:4px;cursor:pointer;">'
      + 'Skip</button>'
      + '<button id="tutorial-next-btn" style="' + nextStyle
      + 'font-size:11px;font-weight:600;padding:5px 14px;border-radius:4px;cursor:pointer;">'
      + nextLabel + '</button>'
      + '</div>';
  }

  // ------------------------------------------------------------------
  // Step rendering
  // ------------------------------------------------------------------

  function _renderStep() {
    var step = STEPS[_step];
    if (!step) { _close(); return; }

    var targetEl = _doc ? _doc.getElementById(step.targetId) : null;
    if (!targetEl) {
      // Element not in DOM — skip to next step silently
      _step++;
      if (_step >= STEPS.length) { _close(); return; }
      _renderStep();
      return;
    }

    _positionSpotlight(targetEl);

    _tooltipEl.innerHTML = _buildTooltipHtml(step, _step, STEPS.length);
    _tooltipEl.style.display = 'block';

    // Defer positioning until browser has painted the tooltip
    if (typeof requestAnimationFrame !== 'undefined') {
      requestAnimationFrame(function () { _positionTooltip(targetEl); });
    } else {
      _positionTooltip(targetEl);
    }

    // Wire buttons
    var nextBtn = _doc.getElementById('tutorial-next-btn');
    var skipBtn = _doc.getElementById('tutorial-skip-btn');
    if (nextBtn) nextBtn.addEventListener('click', next);
    if (skipBtn) skipBtn.addEventListener('click', skip);
  }

  // ------------------------------------------------------------------
  // Start prompt (shown before step 1 for experienced-player skip)
  // ------------------------------------------------------------------

  function _hideStartPrompt() {
    if (_startPromptEl) _startPromptEl.style.display = 'none';
  }

  /**
   * Show a centred modal before the tutorial begins.
   * Experienced players can dismiss the entire tutorial from here.
   * @param {object} [options] - { document } override for testing
   */
  function showStartPrompt(options) {
    init(options);  // always update _doc and overlay refs
    if (!_doc) return;

    // Reuse existing element in current doc, or create new one
    _startPromptEl = _doc.getElementById(START_PROMPT_ID);
    if (!_startPromptEl) {
      _startPromptEl = _doc.createElement('div');
      _startPromptEl.id = START_PROMPT_ID;
      _startPromptEl.style.cssText = 'position:fixed;z-index:10003;pointer-events:auto;display:none;'
        + 'top:50%;left:50%;transform:translate(-50%,-50%);'
        + 'background:#0f172a;border:1px solid #334155;border-radius:8px;'
        + 'padding:24px 28px;box-shadow:0 8px 40px rgba(0,0,0,0.75);'
        + 'max-width:360px;width:90%;text-align:center;';
      _doc.body.appendChild(_startPromptEl);
    }

    _startPromptEl.innerHTML = '<div style="font-size:16px;font-weight:700;color:#f1f5f9;margin-bottom:10px;">'
      + 'Welcome to the Adventure!'
      + '</div>'
      + '<div style="font-size:12px;color:#94a3b8;line-height:1.6;margin-bottom:18px;">'
      + 'New here? Our tutorial will guide you through the basics. '
      + 'Experienced players can skip straight to the action.'
      + '</div>'
      + '<div style="display:flex;gap:10px;justify-content:center;">'
      + '<button id="tutorial-prompt-skip-btn" style="background:#1e293b;border:1px solid #475569;'
      + 'color:#94a3b8;font-size:12px;padding:7px 16px;border-radius:4px;cursor:pointer;">'
      + 'Skip Tutorial</button>'
      + '<button id="tutorial-prompt-start-btn" style="background:#d97706;border:1px solid #b45309;'
      + 'color:#fff;font-size:12px;font-weight:600;padding:7px 18px;border-radius:4px;cursor:pointer;">'
      + 'Start Tutorial</button>'
      + '</div>';

    // Show overlay backdrop + prompt
    if (_overlayEl) _overlayEl.style.display = 'block';
    _startPromptEl.style.display = 'block';

    var startBtn = _doc.getElementById('tutorial-prompt-start-btn');
    var skipBtn = _doc.getElementById('tutorial-prompt-skip-btn');

    if (startBtn) {
      startBtn.addEventListener('click', function () {
        _hideStartPrompt();
        start(options);
      });
    }
    if (skipBtn) {
      skipBtn.addEventListener('click', function () {
        _hideStartPrompt();
        if (_overlayEl) _overlayEl.style.display = 'none';
        _markDone();
      });
    }
  }

  // ------------------------------------------------------------------
  // Internal close (no public alias — use skip() or let next() exhaust steps)
  // ------------------------------------------------------------------

  function _close() {
    _active = false;
    _markDone();
    if (_overlayEl) _overlayEl.style.display = 'none';
    if (_spotlightEl) _spotlightEl.style.display = 'none';
    if (_tooltipEl) _tooltipEl.style.display = 'none';
  }

  // ------------------------------------------------------------------
  // Public API
  // ------------------------------------------------------------------

  /**
   * Create overlay DOM elements and attach them to the document body.
   * Safe to call multiple times (idempotent).
   */
  function init(options) {
    _doc = _getDoc(options);
    if (!_doc) return null;

    if (_doc.getElementById(OVERLAY_ID)) {
      // Already initialised — grab references
      _overlayEl = _doc.getElementById(OVERLAY_ID);
      _spotlightEl = _doc.getElementById(SPOTLIGHT_ID);
      _tooltipEl = _doc.getElementById(TOOLTIP_ID);
      return _overlayEl;
    }

    // Full-screen backdrop (pointer-events off so clicks pass through)
    _overlayEl = _doc.createElement('div');
    _overlayEl.id = OVERLAY_ID;
    _overlayEl.style.cssText = 'position:fixed;inset:0;z-index:10000;pointer-events:none;display:none;';
    _doc.body.appendChild(_overlayEl);

    // Spotlight: box-shadow creates the darkened surround; border highlights target
    _spotlightEl = _doc.createElement('div');
    _spotlightEl.id = SPOTLIGHT_ID;
    _spotlightEl.style.cssText = 'position:fixed;z-index:10001;pointer-events:none;'
      + 'border-radius:4px;'
      + 'box-shadow:0 0 0 9999px rgba(0,0,0,0.72);'
      + 'border:2px solid #f59e0b;'
      + 'display:none;transition:top 0.2s,left 0.2s,width 0.2s,height 0.2s;';
    _doc.body.appendChild(_spotlightEl);

    // Tooltip panel (pointer-events on so buttons are clickable)
    _tooltipEl = _doc.createElement('div');
    _tooltipEl.id = TOOLTIP_ID;
    _tooltipEl.style.cssText = 'position:fixed;z-index:10002;pointer-events:auto;display:none;'
      + 'background:#0f172a;border:1px solid #334155;border-radius:6px;'
      + 'padding:14px 16px;box-shadow:0 8px 32px rgba(0,0,0,0.65);';
    _doc.body.appendChild(_tooltipEl);

    return _overlayEl;
  }

  /**
   * Start the tutorial from step 0.
   * @param {object} [options] - { document } override for testing
   */
  function start(options) {
    if (!_overlayEl) init(options);
    _step = 0;
    _active = true;
    if (_overlayEl) _overlayEl.style.display = 'block';
    if (_spotlightEl) _spotlightEl.style.display = 'block';
    _renderStep();
  }

  /** Advance to the next step (or finish if on last step). */
  function next() {
    _step++;
    if (_step >= STEPS.length) {
      _close();
      return;
    }
    _renderStep();
  }

  /** Immediately close and mark the tutorial as completed. */
  function skip() {
    _close();
  }

  /** Whether the tutorial overlay is currently active. */
  function isActive() { return _active; }

  /** Whether the player has already completed (or skipped) the tutorial. */
  function isDone() { return _isDone(); }

  /** Current zero-based step index. */
  function getCurrentStep() { return _step; }

  /** Return a copy of the steps array (for inspection / testing). */
  function getSteps() { return STEPS.slice(); }

  /**
   * Clear the completion flag so the tutorial will show again.
   * Useful for admin reset and testing.
   */
  function reset() {
    _clearDone();
    _active = false;
    _step = 0;
    if (_overlayEl) _overlayEl.style.display = 'none';
    if (_spotlightEl) _spotlightEl.style.display = 'none';
    if (_tooltipEl) _tooltipEl.style.display = 'none';
    if (_startPromptEl) _startPromptEl.style.display = 'none';
  }

  /**
   * Start the tutorial only if it has not been completed before.
   * Call this after the game UI has loaded.
   * @returns {boolean} true if the tutorial was started, false if already done.
   */
  function autoStart(options) {
    if (_isDone()) return false;
    showStartPrompt(options);
    return true;
  }

  return {
    OVERLAY_ID: OVERLAY_ID,
    SPOTLIGHT_ID: SPOTLIGHT_ID,
    TOOLTIP_ID: TOOLTIP_ID,
    START_PROMPT_ID: START_PROMPT_ID,
    STEPS: STEPS,
    init: init,
    start: start,
    next: next,
    skip: skip,
    isActive: isActive,
    isDone: isDone,
    getCurrentStep: getCurrentStep,
    getSteps: getSteps,
    reset: reset,
    autoStart: autoStart,
    showStartPrompt: showStartPrompt
  };
})();

if (typeof module !== 'undefined' && module.exports) {
  module.exports = TutorialOverlay;
}
