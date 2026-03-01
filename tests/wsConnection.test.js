'use strict';

const WsConnection = require('../public/js/wsConnection');

let passed = 0;
let failed = 0;

function assert(condition, message) {
  if (condition) {
    console.log('  PASS:', message);
    passed++;
  } else {
    console.error('  FAIL:', message);
    failed++;
  }
}

function assertEqual(actual, expected, message) {
  if (actual === expected) {
    console.log('  PASS:', message);
    passed++;
  } else {
    console.error('  FAIL:', message, '| expected:', JSON.stringify(expected), '| got:', JSON.stringify(actual));
    failed++;
  }
}

// --- Mock WebSocket factory ---

function makeMockWs() {
  var ws = {
    readyState: 0, // CONNECTING
    sentMessages: [],
    closed: false,
    onopen: null,
    onclose: null,
    onmessage: null,
    onerror: null,
    send: function (data) { ws.sentMessages.push(data); },
    close: function () { ws.closed = true; ws.readyState = 2; },
    _open: function () {
      ws.readyState = 1;
      if (ws.onopen) ws.onopen({});
    },
    _close: function (code, reason) {
      ws.readyState = 3;
      if (ws.onclose) ws.onclose({ code: code || 1000, reason: reason || '' });
    },
    _message: function (data) {
      if (ws.onmessage) ws.onmessage({ data: data });
    },
    _error: function () {
      if (ws.onerror) ws.onerror({ type: 'error' });
    }
  };
  return ws;
}

function makeMockWsClass(wsInstance) {
  var WS = function () { return wsInstance; };
  WS.prototype = {};
  return WS;
}

// Reset module state between tests
function reset() {
  WsConnection._reset();
}

// --- API surface ---

console.log('\n[API surface]');
assert(typeof WsConnection.init === 'function', 'init is a function');
assert(typeof WsConnection.connect === 'function', 'connect is a function');
assert(typeof WsConnection.disconnect === 'function', 'disconnect is a function');
assert(typeof WsConnection.send === 'function', 'send is a function');
assert(typeof WsConnection.getState === 'function', 'getState is a function');
assert(typeof WsConnection._reset === 'function', '_reset is a function');
assert(typeof WsConnection.STATES === 'object', 'STATES is an object');

// --- STATES constants ---

console.log('\n[STATES]');
assertEqual(WsConnection.STATES.CONNECTING, 'connecting', 'STATES.CONNECTING is connecting');
assertEqual(WsConnection.STATES.OPEN, 'open', 'STATES.OPEN is open');
assertEqual(WsConnection.STATES.CLOSING, 'closing', 'STATES.CLOSING is closing');
assertEqual(WsConnection.STATES.CLOSED, 'closed', 'STATES.CLOSED is closed');
assertEqual(WsConnection.STATES.DISCONNECTED, 'disconnected', 'STATES.DISCONNECTED is disconnected');

// --- getState ---

console.log('\n[getState]');

reset();
assertEqual(WsConnection.getState(), 'disconnected', 'getState returns disconnected when no ws');

var ws0 = makeMockWs(); ws0.readyState = 0;
assertEqual(WsConnection.getState({ ws: ws0 }), 'connecting', 'getState returns connecting for readyState 0');

var ws1 = makeMockWs(); ws1.readyState = 1;
assertEqual(WsConnection.getState({ ws: ws1 }), 'open', 'getState returns open for readyState 1');

var ws2 = makeMockWs(); ws2.readyState = 2;
assertEqual(WsConnection.getState({ ws: ws2 }), 'closing', 'getState returns closing for readyState 2');

var ws3 = makeMockWs(); ws3.readyState = 3;
assertEqual(WsConnection.getState({ ws: ws3 }), 'closed', 'getState returns closed for readyState 3');

var wsUnk = makeMockWs(); wsUnk.readyState = 99;
assertEqual(WsConnection.getState({ ws: wsUnk }), 'disconnected', 'getState returns disconnected for unknown readyState');

// --- connect ---

console.log('\n[connect]');

reset();
// connect with no WebSocket class returns null
var noWs = WsConnection.connect('ws://localhost', { WebSocket: null });
assertEqual(noWs, null, 'connect returns null when no WebSocket class available');

reset();
// connect creates and returns ws instance
var mockWs = makeMockWs();
var MockWsClass = makeMockWsClass(mockWs);
var result = WsConnection.connect('ws://localhost', { WebSocket: MockWsClass });
assert(result === mockWs, 'connect returns the WebSocket instance');

reset();
// connect sets up onopen
var openFired = false;
var mockWs2 = makeMockWs();
WsConnection.connect('ws://localhost', {
  WebSocket: makeMockWsClass(mockWs2),
  onOpen: function () { openFired = true; }
});
mockWs2._open();
assert(openFired, 'connect wires onOpen callback');

reset();
// connect sets up onclose
var closeFired = false;
var mockWs3 = makeMockWs();
WsConnection.connect('ws://localhost', {
  WebSocket: makeMockWsClass(mockWs3),
  onClose: function () { closeFired = true; }
});
mockWs3._close();
assert(closeFired, 'connect wires onClose callback');

reset();
// connect sets up onmessage (JSON parsed)
var receivedMsg = null;
var mockWs4 = makeMockWs();
WsConnection.connect('ws://localhost', {
  WebSocket: makeMockWsClass(mockWs4),
  onMessage: function (msg) { receivedMsg = msg; }
});
mockWs4._message(JSON.stringify({ type: 'connected', clientId: 'abc' }));
assert(receivedMsg !== null, 'connect wires onMessage callback');
assertEqual(receivedMsg.type, 'connected', 'onMessage receives parsed JSON type');
assertEqual(receivedMsg.clientId, 'abc', 'onMessage receives parsed JSON data');

reset();
// connect onmessage with invalid JSON falls back to raw
var rawMsg = null;
var mockWs5 = makeMockWs();
WsConnection.connect('ws://localhost', {
  WebSocket: makeMockWsClass(mockWs5),
  onMessage: function (msg) { rawMsg = msg; }
});
mockWs5._message('not-json');
assert(rawMsg !== null, 'onMessage fires for invalid JSON');
assertEqual(rawMsg.type, 'raw', 'onMessage falls back to raw type for non-JSON');
assertEqual(rawMsg.data, 'not-json', 'onMessage includes original data for non-JSON');

reset();
// connect sets up onerror
var errorFired = false;
var mockWs6 = makeMockWs();
WsConnection.connect('ws://localhost', {
  WebSocket: makeMockWsClass(mockWs6),
  onError: function () { errorFired = true; }
});
mockWs6._error();
assert(errorFired, 'connect wires onError callback');

reset();
// connect works without callbacks (no throw)
var mockWs7 = makeMockWs();
WsConnection.connect('ws://localhost', { WebSocket: makeMockWsClass(mockWs7) });
mockWs7._open();
mockWs7._message(JSON.stringify({ type: 'ping' }));
mockWs7._error();
mockWs7._close();
assert(true, 'connect with no callbacks does not throw on events');

// --- send ---

console.log('\n[send]');

reset();
// send returns false when no ws
var sent = WsConnection.send('ping', null, { ws: null });
assert(sent === false, 'send returns false when ws is null');

// send returns false when ws not open
var wsClosed = makeMockWs(); wsClosed.readyState = 3;
sent = WsConnection.send('ping', null, { ws: wsClosed });
assert(sent === false, 'send returns false when ws is not open (closed)');

// send returns true and sends JSON when open
var wsOpen = makeMockWs(); wsOpen.readyState = 1;
sent = WsConnection.send('ping', null, { ws: wsOpen });
assert(sent === true, 'send returns true when ws is open');
assertEqual(wsOpen.sentMessages.length, 1, 'send calls ws.send once');
var parsedSent = JSON.parse(wsOpen.sentMessages[0]);
assertEqual(parsedSent.type, 'ping', 'send includes type in message');

// send with data payload
var wsOpen2 = makeMockWs(); wsOpen2.readyState = 1;
WsConnection.send('command', { cmd: 'look' }, { ws: wsOpen2 });
var parsedSent2 = JSON.parse(wsOpen2.sentMessages[0]);
assertEqual(parsedSent2.type, 'command', 'send includes type with data payload');
assert(parsedSent2.data !== null && parsedSent2.data.cmd === 'look', 'send includes data payload');

// send with no data defaults to null
var wsOpen3 = makeMockWs(); wsOpen3.readyState = 1;
WsConnection.send('ping', undefined, { ws: wsOpen3 });
var parsedSent3 = JSON.parse(wsOpen3.sentMessages[0]);
assertEqual(parsedSent3.data, null, 'send defaults data to null when undefined');

// send returns false when ws connecting
var wsConnecting = makeMockWs(); wsConnecting.readyState = 0;
sent = WsConnection.send('ping', null, { ws: wsConnecting });
assert(sent === false, 'send returns false when ws is still connecting');

// --- disconnect ---

console.log('\n[disconnect]');

reset();
// disconnect with null ws does not throw
WsConnection.disconnect({ ws: null });
assert(true, 'disconnect with null ws does not throw');

// disconnect closes open ws
var wsToClose = makeMockWs(); wsToClose.readyState = 1;
WsConnection.disconnect({ ws: wsToClose });
assert(wsToClose.closed, 'disconnect calls close() on open ws');

// disconnect closes connecting ws
var wsConnecting2 = makeMockWs(); wsConnecting2.readyState = 0;
WsConnection.disconnect({ ws: wsConnecting2 });
assert(wsConnecting2.closed, 'disconnect calls close() on connecting ws');

// disconnect does not call close on already closed ws
var wsAlreadyClosed = makeMockWs(); wsAlreadyClosed.readyState = 3;
wsAlreadyClosed.close = function () { wsAlreadyClosed.closeCalledCount = (wsAlreadyClosed.closeCalledCount || 0) + 1; };
WsConnection.disconnect({ ws: wsAlreadyClosed });
assertEqual(wsAlreadyClosed.closeCalledCount || 0, 0, 'disconnect does not call close on already-closed ws');

// --- init ---

console.log('\n[init]');

reset();
// init with no url returns null
var initResult = WsConnection.init({});
assertEqual(initResult, null, 'init returns null when no url provided');

// init with null options returns null
reset();
var initNull = WsConnection.init(null);
assertEqual(initNull, null, 'init returns null when options is null');

// init with url calls connect and returns ws
reset();
var mockWsInit = makeMockWs();
var wsFromInit = WsConnection.init({
  url: 'ws://localhost:3000',
  WebSocket: makeMockWsClass(mockWsInit)
});
assert(wsFromInit === mockWsInit, 'init returns connected ws when url provided');

// init stores callbacks (onOpen fires after init+connect)
reset();
var initOpenFired = false;
var mockWsInitCb = makeMockWs();
WsConnection.init({
  url: 'ws://localhost:3000',
  WebSocket: makeMockWsClass(mockWsInitCb),
  onOpen: function () { initOpenFired = true; }
});
mockWsInitCb._open();
assert(initOpenFired, 'init wires onOpen callback through connect');

// --- module-level state (no ws option = uses internal _ws) ---

console.log('\n[module-level state]');

reset();
assertEqual(WsConnection.getState(), 'disconnected', 'getState is disconnected after reset');

var mockWsMod = makeMockWs();
WsConnection.connect('ws://localhost', { WebSocket: makeMockWsClass(mockWsMod) });
// readyState is 0 after construction in our mock
assertEqual(WsConnection.getState(), 'connecting', 'getState is connecting after connect before open');

mockWsMod._open();
// After open, readyState becomes 1
assertEqual(WsConnection.getState(), 'open', 'getState is open after ws fires onopen');

mockWsMod._close();
// After close, _ws is cleared (onclose clears _ws)
assertEqual(WsConnection.getState(), 'disconnected', 'getState is disconnected after ws closes');

// --- Summary ---
console.log('\n---');
console.log('Results:', passed, 'passed,', failed, 'failed');

if (failed > 0) {
  process.exit(1);
}
