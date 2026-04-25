'use strict';

var NpcDialogue = (function () {
  var MODAL_ID = 'npc-dialogue-modal';
  var _onCommand = null;
  var _onQuestAccept = null;
  var _onQuestTrack = null;
  var _onQuestTurnIn = null;
  var _onQuestDeliver = null;
  var _onClose = null;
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
    + 'border-radius:6px;min-width:340px;max-width:500px;width:100%;'
    + 'box-shadow:0 8px 24px rgba(0,0,0,0.6);max-height:85vh;display:flex;flex-direction:column;';

  var HEADER_STYLE = 'padding:8px 12px 6px;border-bottom:1px solid rgb(51 65 85);'
    + 'font-weight:bold;color:rgb(34 197 94);font-size:13px;flex-shrink:0;';

  var BODY_STYLE = 'padding:10px 12px;overflow-y:auto;flex:1;';

  var DESC_STYLE = 'color:rgb(148 163 184);font-size:11px;font-style:italic;margin-bottom:8px;';

  var BTN_STYLE = 'display:block;width:100%;text-align:left;padding:5px 8px;'
    + 'background:rgb(30 41 59);border:1px solid rgb(71 85 105);'
    + 'border-radius:3px;color:rgb(148 163 184);font-size:11px;cursor:pointer;margin-bottom:4px;';

  var SHOP_BTN_STYLE    = BTN_STYLE.replace('rgb(71 85 105)', 'rgb(180 120 40)').replace('rgb(148 163 184)', 'rgb(251 191 36)');
  var QUEST_BTN_STYLE   = BTN_STYLE.replace('rgb(71 85 105)', 'rgb(80 100 170)').replace('rgb(148 163 184)', 'rgb(147 197 253)');
  var TURNIN_BTN_STYLE  = BTN_STYLE.replace('rgb(71 85 105)', 'rgb(30 100 60)').replace('rgb(148 163 184)', 'rgb(110 231 183)');
  var DELIVER_BTN_STYLE = BTN_STYLE.replace('rgb(71 85 105)', 'rgb(120 53 15)').replace('rgb(148 163 184)', 'rgb(253 186 116)');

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

    // Auto: Turn-in quests (show first — player is returning)
    var turnIns = Array.isArray(npc.turnInQuests) ? npc.turnInQuests : [];
    turnIns.forEach(function(q) {
      html += '<button data-action="turnin-quest" data-quest-id="' + q.id + '" data-quest-name="' + esc(q.name) + '" '
        + 'style="' + TURNIN_BTN_STYLE + '">&#10003; Turn In: ' + esc(q.name) + '</button>';
    });

    // Auto: Delivery quests (active quests with a deliver objective here)
    var deliveries = Array.isArray(npc.deliveryQuests) ? npc.deliveryQuests : [];
    deliveries.forEach(function(dq) {
      var label = '&#128666; [Delivery] ' + esc(dq.questName);
      if (dq.giveItem) label += ' — give ' + esc(dq.giveItem);
      html += '<button data-action="deliver-quest" data-quest-id="' + dq.questId + '" data-npc-id="' + esc(String(npc.id)) + '" '
        + 'data-give-item="' + esc(dq.giveItem || '') + '" data-receive-item="' + esc(dq.receiveItem || '') + '" '
        + 'style="' + DELIVER_BTN_STYLE + '">' + label + '</button>';
    });

    // Auto: Available quest button
    var quests = Array.isArray(npc.availableQuests) ? npc.availableQuests : [];
    if (quests.length > 0) {
      var label2 = quests.length === 1 ? 'I have a job for you.' : 'I have ' + quests.length + ' jobs for you.';
      html += '<button data-action="quests" style="' + QUEST_BTN_STYLE + '">' + label2 + '</button>';
    }

    if (buttons.length === 0 && !npc.hasShop && quests.length === 0 && deliveries.length === 0 && turnIns.length === 0) {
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
      // Rewards summary — stacked rows
      var rew = q.rewards || {};
      var hasReward = false;
      var rewHtml = '<div style="background:rgb(15 25 50);border:1px solid rgb(51 65 85);border-radius:4px;'
                  + 'padding:7px 10px;margin-bottom:8px;font-size:12px;">'
                  + '<div style="color:rgb(148 163 184);font-size:10px;font-weight:700;text-transform:uppercase;'
                  + 'letter-spacing:.05em;margin-bottom:5px;">Rewards</div>';
      if (rew.xp) {
        rewHtml += '<div style="color:rgb(251 191 36);">Experience: ' + rew.xp + ' XP</div>';
        hasReward = true;
      }
      // Currency
      var cur = rew.currency || {};
      var moneyParts = [];
      if (cur.gold   || (!cur.gold && rew.gold)) moneyParts.push((cur.gold || rew.gold) + ' gold');
      if (cur.silver) moneyParts.push(cur.silver + ' silver');
      if (cur.copper) moneyParts.push(cur.copper + ' copper');
      if (moneyParts.length) {
        rewHtml += '<div style="color:rgb(251 191 36);">Money: ' + moneyParts.join(', ') + '</div>';
        hasReward = true;
      }
      // Items
      if (Array.isArray(rew.items) && rew.items.length) {
        var itemList = rew.items.filter(function(it){ return it && it.name; }).map(function(it){
          return (it.quantity && it.quantity > 1 ? it.quantity + 'x ' : '') + it.name;
        });
        if (itemList.length) {
          rewHtml += '<div style="color:rgb(251 191 36);">Item' + (itemList.length > 1 ? 's' : '') + ': ' + itemList.join(', ') + '</div>';
          hasReward = true;
        }
      }
      // Stat bonuses
      if (Array.isArray(rew.stats) && rew.stats.length) {
        var statLabels = { strength:'Strength', agility:'Agility', intelligence:'Intelligence',
          wisdom:'Wisdom', constitution:'Constitution', charisma:'Charisma', max_health:'Max Health' };
        rew.stats.forEach(function(s) {
          if (s && s.stat && s.amount) {
            rewHtml += '<div style="color:rgb(192 132 252);">+' + s.amount + ' ' + (statLabels[s.stat] || s.stat) + ' (permanent)</div>';
            hasReward = true;
          }
        });
      }
      // Skill Points
      if (rew.sp) {
        rewHtml += '<div style="color:rgb(251 191 36);">Skill Points: ' + rew.sp + '</div>';
        hasReward = true;
      }
      rewHtml += '</div>';
      if (hasReward) html += rewHtml;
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

  function renderQuestAccepted(npc, questName, questId, startItems) {
    var el = getEl();
    if (!el) return;

    var TRACK_LABEL = 'color:rgb(148 163 184);font-size:12px;display:flex;align-items:center;gap:6px;'
      + 'cursor:pointer;padding:6px 8px;background:rgb(20 30 55);border-radius:3px;margin-bottom:8px;';

    var html = '<div style="' + PANEL_STYLE + '">';
    html += '<div style="' + HEADER_STYLE + '">' + esc(npc.name) + '</div>';
    html += '<div style="' + BODY_STYLE + '">';
    html += '<div style="color:rgb(134 239 172);font-size:13px;font-weight:bold;margin-bottom:8px;">&#10003; Quest Accepted!</div>';
    html += '<div style="' + RESP_STYLE + '">' + esc(questName) + '</div>';
    if (startItems && startItems.length) {
      html += '<div style="background:rgb(20 40 20);border:1px solid rgb(34 197 94);border-radius:4px;padding:6px 10px;margin-bottom:8px;">';
      html += '<div style="color:rgb(134 239 172);font-size:11px;font-weight:bold;margin-bottom:4px;">Items Received:</div>';
      startItems.forEach(function(name) {
        html += '<div style="color:rgb(232 184 75);font-size:12px;">&#9670; ' + esc(name) + '</div>';
      });
      html += '</div>';
    }
    html += '<label style="' + TRACK_LABEL + '">'
      + '<input type="checkbox" data-action="track-quest" data-quest-id="' + (questId || 0) + '" checked '
      + 'style="width:14px;height:14px;accent-color:rgb(99 102 241);cursor:pointer;flex-shrink:0;">'
      + 'Track this quest</label>';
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

    if (action === 'track-quest') {
      var tqId = parseInt(btn.getAttribute('data-quest-id'), 10);
      if (_onQuestTrack) _onQuestTrack(tqId, btn.checked);
      return;
    }

    if (action === 'turnin-quest') {
      var tiId = parseInt(btn.getAttribute('data-quest-id'), 10);
      var tiName = btn.getAttribute('data-quest-name');
      if (_onQuestTurnIn) _onQuestTurnIn(tiId, tiName);
      return;
    }

    if (action === 'deliver-quest') {
      var dqId    = parseInt(btn.getAttribute('data-quest-id'), 10);
      var dNpcId  = parseInt(btn.getAttribute('data-npc-id'), 10);
      var dGive   = btn.getAttribute('data-give-item') || '';
      var dRecv   = btn.getAttribute('data-receive-item') || '';
      if (_onQuestDeliver) _onQuestDeliver(dqId, dNpcId, dGive, dRecv);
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
    _onQuestTrack = (options && options.onQuestTrack) || null;
    _onQuestTurnIn = (options && options.onQuestTurnIn) || null;
    _onQuestDeliver = (options && options.onQuestDeliver) || null;
    _onClose = (options && options.onClose) || null;
    renderButtons(npc);
  }

  function close() {
    var el = getEl();
    if (el) el.style.display = 'none';
    var closedNpc = _npcData;
    _npcData = null;
    _onCommand = null;
    _onQuestAccept = null;
    _onQuestTrack = null;
    _onQuestTurnIn = null;
    _onQuestDeliver = null;
    var cb = _onClose;
    _onClose = null;
    if (cb && closedNpc) cb(closedNpc);
  }

  function deliveryResult(data) {
    var el = getEl();
    if (!el || !_npcData) return;
    var html = '<div style="' + PANEL_STYLE + '">';
    html += '<div style="' + HEADER_STYLE + '">' + esc(_npcData.name) + '</div>';
    html += '<div style="' + BODY_STYLE + '">';
    if (!data.success) {
      html += '<div style="' + RESP_STYLE + 'border-left-color:rgb(239 68 68);">' + esc(data.message || 'Delivery failed.') + '</div>';
    } else {
      var lines = [];
      if (data.gaveItem)     lines.push('You handed over ' + esc(data.gaveItem) + '.');
      if (data.receivedItem) lines.push(_npcData.name + ' gave you ' + esc(data.receivedItem) + '.');
      html += '<div style="' + RESP_STYLE + '">' + (lines.join('<br>') || 'Delivery complete.') + '</div>';
    }
    html += '<button data-action="back" style="' + BTN_STYLE + '">&#8592; Back</button>';
    html += '<button data-action="close" style="' + CLOSE_STYLE + '">Leave</button>';
    html += '</div></div>';
    el.innerHTML = html;
  }

  function questAccepted(questName, questId, startItems) {
    if (_npcData) renderQuestAccepted(_npcData, questName, questId, startItems);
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

  return { init, open, close, questAccepted, questFailed, deliveryResult, MODAL_ID };
})();

if (typeof module !== 'undefined' && module.exports) {
  module.exports = NpcDialogue;
}
