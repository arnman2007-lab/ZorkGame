/**
 * adminEvents — shared in-process event bus.
 * websocket.js (and any other module) emits events here.
 * admin.js SSE endpoint subscribes and forwards to connected admin browsers.
 *
 * Events:
 *   'ticket:created'  { ticket }   — new support ticket submitted by player
 *   'ticket:replied'  { ticket }   — player added a message to existing ticket
 *   'ticket:updated'  { ticket }   — admin saved status/comment
 */
const EventEmitter = require('events');
module.exports = new EventEmitter();
