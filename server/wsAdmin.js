/**
 * wsAdmin.js — Shared store for admin→WebSocket client communication.
 * websocket.js registers/unregisters characters here on join/leave.
 * Admin routes call sendToCharacter() and disconnectUser().
 */

const WebSocket = require('ws');

// characterId (string) → { ws, userId (string) }
const _charMap = new Map();

// userId (string) → Set of characterIds
const _userMap = new Map();

function registerCharacter(charId, userId, ws) {
  const cid = String(charId);
  const uid = String(userId);
  _charMap.set(cid, { ws, userId: uid });
  if (!_userMap.has(uid)) _userMap.set(uid, new Set());
  _userMap.get(uid).add(cid);
}

function unregisterCharacter(charId) {
  const cid = String(charId);
  const entry = _charMap.get(cid);
  if (entry) {
    const chars = _userMap.get(entry.userId);
    if (chars) chars.delete(cid);
  }
  _charMap.delete(cid);
}

function sendToCharacter(charId, msg) {
  const entry = _charMap.get(String(charId));
  if (!entry) return false;
  if (entry.ws.readyState !== WebSocket.OPEN) return false;
  entry.ws.send(JSON.stringify(msg));
  return true;
}

function disconnectUser(userId) {
  const chars = _userMap.get(String(userId)) || new Set();
  let count = 0;
  for (const cid of chars) {
    const entry = _charMap.get(cid);
    if (entry && entry.ws.readyState === WebSocket.OPEN) {
      entry.ws.close(1001, 'Disconnected by admin');
      count++;
    }
  }
  return count;
}

function closeCharacter(charId) {
  const entry = _charMap.get(String(charId));
  if (entry && entry.ws.readyState === WebSocket.OPEN) {
    entry.ws.close(4001, 'Character locked');
    return true;
  }
  return false;
}

function isOnline(charId) {
  const e = _charMap.get(String(charId));
  return !!(e && e.ws.readyState === WebSocket.OPEN);
}

function getOnlineCharacterIds() {
  const result = [];
  for (const [cid, entry] of _charMap) {
    if (entry.ws.readyState === WebSocket.OPEN) result.push(cid);
  }
  return result;
}

module.exports = { registerCharacter, unregisterCharacter, sendToCharacter, disconnectUser, closeCharacter, isOnline, getOnlineCharacterIds };
