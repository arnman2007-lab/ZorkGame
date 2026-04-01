'use strict';

var NpcDialogue = (function () {
  var MODAL_ID = 'npc-dialogue-modal';
  var _onCommand = null;
  var _onQuestAccept = null;
  var _npcData = null;

  function esc(str) {
    return String(str)
      .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;').replace(/'/g, '&#39;');
  }

  function getEl() {
    return document.getElementById(MODAL_ID);
  }

  // ── Render helpers ────────────────────────────────────────────────────────

  var PANEL_STYLE = 'background:rgb(15 23 42);border:1px solid rgb(71 85 105);'
    + 'border-radius:6px;min-width:300px;max-width:440px;width:100%;'
    + 'box-shadow:0 8px 24px rgba(0,0,0,0.6);max-height:85vh;display:flex;flex-direction:column;';

  var HEADER_STYLE = 'padding:8px 12px 6px;border-bottom:1px solid rgb(51 65 85);'
    + 'font-weight:bold;color:rgb(34 197 94);font-size:13px;flex-shrink:0;';

  var BODY_STYLE = 'padding:10px 12px;overflow-y:auto;flex:1;';

  var DESC_STYLE = 'color:rgb(148 163 184);font-size:11px;font-style:italic;margin-bottom:8px;';

  var BTN_STYLE = 'display:block;width:100%;text-align:left;padding:5px 8px;'
    + 'background:rgb(30 41 59);border:1px solid rgb(71 85 105);'
    + 'border-radius:3px;color:rgb(148 163 184);font-size:11px;cursor:pointer;margin-bottom:4px;';

  var SHOP_BTN_STYLE = BTN_STYLE.replace('rgb(71 85 105)', 'rgb(180 120 40)').replace('rgb(148 163 184)', 'rgb(251 191 36)');
  var QUEST_BTN_STYLE = BTN_STYLE.replace('rgb(71 85 105)', 'rgb(80 100 170)').replace('rgb(148 163 184)', 'rgb(147 197 253)');

  var CLOSE_STYLE = 'display:block;width:100%;text-align:center;padding:5px 8px;'
    + 'background:rgb(51 65 85);border:none;border-radius:3px;'
    + 'color:rgb(100 116 139);font-size:11px;cursor:pointer;margin-top:6px;';

  var RESP_STYLE = 'color:rgb(226 232 240);font-size:12px;line-height:1.6;'
    + 'background:rgb(20 30 50);border-left:2px solid rgb(34 197 94);'
    + 'padding:8px 10px;border-radius:3px;margin-bottom:10px;';

  // ── Main button view ───────────────────────────────────────────────────────

  function renderButtons(npc) {
    var el = getEl();
    if (!el) return;

    var html = '<div style="' + PANEL_STYLE + '">';
    html += '<div style="' + HEADER_STYLE + '">' + esc(npc.name) + '</div>';
    html += '<div style="' + BODY_STYLE + '">';

    if (npc.description) {
      html += '<div style="' + DESC_STYLE + '">' + esc(npc.description) + '</div>';
    }

    // Conversation buttons
    var buttons = Array.isArray(npc.buttons) ? npc.buttons : [];
    var STORY_BTN_STYLE = BTN_STYLE.replace('rgb(71 85 105)', 'rgb(109 40 217)').replace('rgb(148 163 184)', 'rgb(196 181 253)');
    buttons.forEach(function (btn, i) {
      if (!btn.label) return;
      if (btn.type === 'story') {
        html += '<button data-btn-idx="' + i + '" data-btn-type="story" style="' + STORY_BTN_STYLE + '">&#128218; ' + esc(btn.label) + '</button>';
      } else {
        html += '<button data-btn-idx="' + i + '" style="' + BTN_STYLE + '">' + esc(btn.label) + '</button>';
      }
    });

    // Auto: Shop button
    if (npc.hasShop) {
      html += '<button data-action="shop" style="' + SHOP_BTN_STYLE + '">Browse Wares</button>';
    }

    // Auto: Quest button
    var quests = Array.isArray(npc.availableQuests) ? npc.availableQuests : [];
    if (quests.length > 0) {
      var label = quests.length === 1 ? 'I have a job for you.' : 'I have ' + quests.length + ' jobs for you.';
      html += '<button data-action="quests" style="' + QUEST_BTN_STYLE + '">' + label + '</button>';
    }

    if (buttons.length === 0 && !npc.hasShop && quests.length === 0) {
      html += '<div style="color:rgb(100 116 139);font-size:11px;font-style:italic;margin-bottom:8px;">'
        + esc(npc.name) + ' nods but says nothing.</div>';
    }

    html += '<button data-action="close" style="' + CLOSE_STYLE + '">Leave</button>';
    html += '</div></div>';

    el.innerHTML = html;
    el.style.display = 'flex';
  }

  // ── Response view (after clicking a conversation button) ──────────────────

  function renderResponse(npc, btnIdx) {
    var el = getEl();
    if (!el) return;
    var buttons = Array.isArray(npc.buttons) ? npc.buttons : [];
    var btn = buttons[btnIdx];
    if (!btn) return;
    var responses = Array.isArray(btn.responses) ? btn.responses.filter(Boolean) : [];
    var text = responses.length > 0
      ? responses[Math.floor(Math.random() * responses.length)]
      : '...';

    var html = '<div style="' + PANEL_STYLE + '">';
    html += '<div style="' + HEADER_STYLE + '">' + esc(npc.name) + '</div>';
    html += '<div style="' + BODY_STYLE + '">';
    html += '<div style="color:rgb(100 116 139);font-size:10px;margin-bottom:6px;">'
      + esc(btn.label) + '</div>';
    html += '<div style="' + RESP_STYLE + '">' + esc(text) + '</div>';
    html += '<button data-action="back" style="' + BTN_STYLE + '">&#8592; Back</button>';
    html += '<button data-action="close" style="' + CLOSE_STYLE + '">Leave</button>';
    html += '</div></div>';

    el.innerHTML = html;
  }

  // ── Story view (sequential pages) ─────────────────────────────────────────

  function renderStoryPage(npc, btnIdx, pageIdx) {
    var el = getEl();
    if (!el) return;
    var buttons = Array.isArray(npc.buttons) ? npc.buttons : [];
    var btn = buttons[btnIdx];
    if (!btn) return;
    var pages = Array.isArray(btn.pages) ? btn.pages.filter(Boolean) : [];
    var page = pages[pageIdx] || '...';
    var isLast = pageIdx >= pages.length - 1;
    var pageNum = pageIdx + 1;
    var total = pages.length;

    var STORY_RESP_STYLE = 'color:rgb(226 232 240);font-size:12px;line-height:1.7;'
      + 'background:rgb(20 30 50);border-left:2px solid rgb(167 139 250);'
      + 'padding:10px 12px;border-radius:3px;margin-bottom:10px;';

    var html = '<div style="' + PANEL_STYLE + '">';
    html += '<div style="' + HEADER_STYLE + '">' + esc(npc.name) + '</div>';
    html += '<div style="' + BODY_STYLE + '">';
    html += '<div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:6px;">';
    html += '<div style="color:rgb(100 116 139);font-size:10px;">' + esc(btn.label) + '</div>';
    html += '<div style="color:rgb(124 58 237);font-size:10px;">' + pageNum + ' / ' + total + '</div>';
    html += '</div>';
    html += '<div style="' + STORY_RESP_STYLE + '">' + esc(page) + '</div>';
    if (!isLast) {
      html += '<button data-action="story-next" data-btn-idx="' + btnIdx + '" data-page-idx="' + (pageIdx + 1) + '" '
        + 'style="' + BTN_STYLE.replace('rgb(148 163 184)', 'rgb(167 139 250)').replace('rgb(71 85 105)', 'rgb(109 40 217)') + '">'
        + 'Continue &#8594;</button>';
    }
    html += '<button data-action="back" style="' + BTN_STYLE + '">&#8592; Back</button>';
    html += '<button data-action="close" style="' + CLOSE_STYLE + '">Leave</button>';
    html += '</div></div>';

    el.innerHTML = html;
  }

  // ── Quest list view ────────────────────────────────────────────────────────

  function renderQuests(npc) {
    var el = getEl();
    if (!el) return;
    var quests = Array.isArray(npc.availableQuests) ? npc.availableQuests : [];

    var html = '<div style="' + PANEL_STYLE + '">';
    html += '<div style="' + HEADER_STYLE + '">' + esc(npc.name) + ' — Available Jobs</div>';
    html += '<div style="' + BODY_STYLE + '">';

    quests.forEach(function (q) {
      html += '<div style="background:rgb(20 30 55);border:1px solid rgb(60 80 140);border-radius:4px;padding:8px 10px;margin-bottom:8px;">';
      html += '<div style="font-weight:bold;color:rgb(147 197 253);font-size:12px;margin-bottom:3px;">' + esc(q.name) + '</div>';
      if (q.description) {
        html += '<div style="color:rgb(148 163 184);font-size:11px;line-height:1.5;margin-bottom:6px;">' + esc(q.description) + '</div>';
      }
      // Rewards summary
      var rewardParts = [];
      if (q.rewards && q.rewards.gold) rewardParts.push(q.rewards.gold + ' gold');
      if (q.rewards && q.rewards.xp) rewardParts.push(q.rewards.xp + ' XP');
      if (q.rewards && q.rewards.sp) rewardParts.push(q.rewards.sp + ' SP');
      if (rewardParts.length > 0) {
        html += '<div style="color:rgb(251 191 36);font-size:10px;margin-bottom:6px;">Reward: ' + rewardParts.join(', ') + '</div>';
      }
      html += '<button data-action="accept-quest" data-quest-id="' + q.id + '" data-quest-name="' + esc(q.name) + '" '
        + 'style="padding:4px 10px;background:rgb(30 80 30);border:1px solid rgb(34 197 94);border-radius:3px;'
        + 'color:rgb(134 239 172);font-size:11px;cursor:pointer;">Accept</button>';
      html += '</div>';
    });

    html += '<button data-action="back" style="' + BTN_STYLE + '">&#8592; Back</button>';
    html += '<button data-action="close" style="' + CLOSE_STYLE + '">Leave</button>';
    html += '</div></div>';

    el.innerHTML = html;
  }

  // ── Quest accepted confirmation ────────────────────────────────────────────

  function renderQuestAccepted(npc, questName) {
    var el = getEl();
    if (!el) return;

    var html = '<div style="' + PANEL_STYLE + '">';
    html += '<div style="' + HEADER_STYLE + '">' + esc(npc.name) + '</div>';
    html += '<div style="' + BODY_STYLE + '">';
    html += '<div style="' + RESP_STYLE + '">Quest accepted: <strong>' + esc(questName) + '</strong></div>';
    html += '<button data-action="quests" style="' + BTN_STYLE + '">&#8592; Back to Jobs</button>';
    html += '<button data-action="close" style="' + CLOSE_STYLE + '">Leave</button>';
    html += '</div></div>';

    el.innerHTML = html;
  }

  // ── Event handling ─────────────────────────────────────────────────────────

  function handleClick(e) {
    var el = getEl();
    if (!el || !_npcData) return;
    var target = e && e.target;
    if (!target) return;

    // Click overlay background
    if (target === el) { close(); return; }

    // Bubble up to find a button with a data attribute
    var btn = target.closest ? target.closest('[data-action],[data-btn-idx]') : target;
    if (!btn) return;

    var action = btn.getAttribute('data-action');
    var btnIdxStr = btn.getAttribute('data-btn-idx');

    if (action === 'close') { close(); return; }
    if (action === 'back') { renderButtons(_npcData); return; }

    if (action === 'shop') {
      close();
      if (_onCommand) _onCommand('shop ' + _npcData.name);
      return;
    }

    if (action === 'quests') {
      renderQuests(_npcData);
      return;
    }

    if (action === 'accept-quest') {
      var questId = parseInt(btn.getAttribute('data-quest-id'), 10);
      var questName = btn.getAttribute('data-quest-name');
      if (_onQuestAccept) _onQuestAccept(questId, questName);
      return;
    }

    if (action === 'story-next') {
      var sBtn = parseInt(btn.getAttribute('data-btn-idx'), 10);
      var sPage = parseInt(btn.getAttribute('data-page-idx'), 10);
      renderStoryPage(_npcData, sBtn, sPage);
      return;
    }

    if (btnIdxStr != null) {
      var bIdx = parseInt(btnIdxStr, 10);
      var bType = btn.getAttribute('data-btn-type');
      if (bType === 'story') {
        renderStoryPage(_npcData, bIdx, 0);
      } else {
        renderResponse(_npcData, bIdx);
      }
      return;
    }
  }

  // ── Public API ─────────────────────────────────────────────────────────────

  function open(npc, options) {
    _npcData = npc;
    _onCommand = (options && options.onCommand) || null;
    _onQuestAccept = (options && options.onQuestAccept) || null;
    renderButtons(npc);
  }

  function close() {
    var el = getEl();
    if (el) el.style.display = 'none';
    _npcData = null;
    _onCommand = null;
    _onQuestAccept = null;
  }

  function questAccepted(questName) {
    if (_npcData) renderQuestAccepted(_npcData, questName);
  }

  function questFailed(message) {
    var el = getEl();
    if (!el || !_npcData) return;
    // Show error briefly, return to quests view
    renderQuests(_npcData);
    var errEl = document.createElement('div');
    errEl.style.cssText = 'color:rgb(248 113 113);font-size:11px;padding:4px 6px;margin-bottom:6px;';
    errEl.textContent = message || 'Could not accept quest.';
    var body = el.querySelector('[style*="overflow-y"]');
    if (body) body.insertBefore(errEl, body.firstChild);
  }

  function init() {
    var existing = document.getElementById(MODAL_ID);
    if (existing) return existing;
    var el = document.createElement('div');
    el.id = MODAL_ID;
    el.style.cssText = 'position:fixed;z-index:9000;inset:0;background:rgba(0,0,0,0.6);'
      + 'display:none;align-items:center;justify-content:center;padding:16px;box-sizing:border-box;';
    el.addEventListener('click', handleClick);
    document.body.appendChild(el);
    return el;
  }

  return { init, open, close, questAccepted, questFailed, MODAL_ID };
})();

if (typeof module !== 'undefined' && module.exports) {
  module.exports = NpcDialogue;
}
