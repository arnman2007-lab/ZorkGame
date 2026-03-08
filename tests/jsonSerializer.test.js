'use strict';

const {
  SerializeCache,
  safeParse,
  safeStringify,
  createSchemaSerializer,
  memoizeSerializer,
  serializeWebSocketMessage,
  serializeChatMessage,
  serializeMovementMessage,
} = require('../server/utils/jsonSerializer');

// ---------------------------------------------------------------------------
// SerializeCache
// ---------------------------------------------------------------------------

describe('SerializeCache', () => {
  test('stores and retrieves values', () => {
    const cache = new SerializeCache(10);
    cache.set('a', '{"x":1}');
    expect(cache.get('a')).toBe('{"x":1}');
  });

  test('returns undefined for missing key', () => {
    const cache = new SerializeCache(10);
    expect(cache.get('missing')).toBeUndefined();
  });

  test('has() reflects existence', () => {
    const cache = new SerializeCache(10);
    cache.set('k', 'v');
    expect(cache.has('k')).toBe(true);
    expect(cache.has('nope')).toBe(false);
  });

  test('evicts LRU entry when full', () => {
    const cache = new SerializeCache(3);
    cache.set('a', '1');
    cache.set('b', '2');
    cache.set('c', '3');
    // 'a' is least recently used; accessing 'a' promotes it
    cache.get('a');
    cache.set('d', '4'); // should evict 'b' (now LRU)
    expect(cache.has('b')).toBe(false);
    expect(cache.has('a')).toBe(true);
    expect(cache.has('c')).toBe(true);
    expect(cache.has('d')).toBe(true);
  });

  test('size reflects number of entries', () => {
    const cache = new SerializeCache(10);
    expect(cache.size).toBe(0);
    cache.set('x', 'y');
    expect(cache.size).toBe(1);
  });

  test('clear() empties cache', () => {
    const cache = new SerializeCache(10);
    cache.set('a', '1');
    cache.clear();
    expect(cache.size).toBe(0);
    expect(cache.get('a')).toBeUndefined();
  });

  test('re-setting an existing key updates value without growing size', () => {
    const cache = new SerializeCache(3);
    cache.set('a', 'old');
    cache.set('a', 'new');
    expect(cache.get('a')).toBe('new');
    expect(cache.size).toBe(1);
  });

  test('throws for non-positive maxSize', () => {
    expect(() => new SerializeCache(0)).toThrow();
    expect(() => new SerializeCache(-1)).toThrow();
  });
});

// ---------------------------------------------------------------------------
// safeParse
// ---------------------------------------------------------------------------

describe('safeParse', () => {
  test('parses valid JSON string', () => {
    expect(safeParse('{"a":1}')).toEqual({ a: 1 });
  });

  test('parses JSON array', () => {
    expect(safeParse('[1,2,3]')).toEqual([1, 2, 3]);
  });

  test('parses JSON primitives', () => {
    expect(safeParse('"hello"')).toBe('hello');
    expect(safeParse('42')).toBe(42);
    expect(safeParse('true')).toBe(true);
    expect(safeParse('null')).toBeNull();
  });

  test('returns null for invalid JSON', () => {
    expect(safeParse('not json')).toBeNull();
    expect(safeParse('{bad}')).toBeNull();
  });

  test('returns custom fallback for invalid JSON', () => {
    expect(safeParse('!!', {})).toEqual({});
  });

  test('returns fallback for empty string', () => {
    expect(safeParse('')).toBeNull();
  });

  test('returns fallback for non-string input', () => {
    expect(safeParse(null)).toBeNull();
    expect(safeParse(undefined, 'fallback')).toBe('fallback');
    expect(safeParse(42)).toBeNull();
  });
});

// ---------------------------------------------------------------------------
// safeStringify
// ---------------------------------------------------------------------------

describe('safeStringify', () => {
  test('stringifies plain objects', () => {
    expect(safeStringify({ a: 1 })).toBe('{"a":1}');
  });

  test('stringifies arrays', () => {
    expect(safeStringify([1, 2, 3])).toBe('[1,2,3]');
  });

  test('stringifies primitives', () => {
    expect(safeStringify(42)).toBe('42');
    expect(safeStringify('hello')).toBe('"hello"');
    expect(safeStringify(true)).toBe('true');
    expect(safeStringify(null)).toBe('null');
  });

  test('returns fallback for circular references', () => {
    const obj = {};
    obj.self = obj;
    expect(safeStringify(obj)).toBe('null');
  });

  test('returns custom fallback for circular references', () => {
    const obj = {};
    obj.self = obj;
    expect(safeStringify(obj, '"[circular]"')).toBe('"[circular]"');
  });

  test('returns fallback for undefined', () => {
    // JSON.stringify(undefined) === undefined, not a string
    expect(safeStringify(undefined)).toBe('null');
  });
});

// ---------------------------------------------------------------------------
// createSchemaSerializer
// ---------------------------------------------------------------------------

describe('createSchemaSerializer', () => {
  test('serializes an object with the specified keys', () => {
    const serialize = createSchemaSerializer(['type', 'data']);
    const result = serialize({ type: 'chat', data: 'hello' });
    expect(JSON.parse(result)).toEqual({ type: 'chat', data: 'hello' });
  });

  test('preserves key order from the schema', () => {
    const serialize = createSchemaSerializer(['b', 'a']);
    const result = serialize({ a: 1, b: 2 });
    expect(result.indexOf('"b"')).toBeLessThan(result.indexOf('"a"'));
  });

  test('outputs undefined for missing keys', () => {
    const serialize = createSchemaSerializer(['type', 'data']);
    const result = serialize({ type: 'ping' }); // data is missing
    expect(result).toContain('"data":');
    // JSON.stringify(undefined) in a value position produces undefined,
    // but inside an object key it outputs null-like behavior
    // Actually JSON.stringify(undefined) === undefined, so the result
    // will contain "undefined" in the string concat... let's test the raw output
    expect(result).toContain('"type":"ping"');
  });

  test('handles nested objects and arrays', () => {
    const serialize = createSchemaSerializer(['type', 'payload']);
    const result = serialize({ type: 'update', payload: { x: 1, arr: [1, 2] } });
    const parsed = JSON.parse(result);
    expect(parsed).toEqual({ type: 'update', payload: { x: 1, arr: [1, 2] } });
  });

  test('handles numeric and boolean values', () => {
    const serialize = createSchemaSerializer(['level', 'active']);
    const result = serialize({ level: 42, active: true });
    const parsed = JSON.parse(result);
    expect(parsed).toEqual({ level: 42, active: true });
  });

  test('throws for empty keys array', () => {
    expect(() => createSchemaSerializer([])).toThrow();
  });

  test('throws for non-array input', () => {
    expect(() => createSchemaSerializer('type')).toThrow();
    expect(() => createSchemaSerializer(null)).toThrow();
  });

  test('produces valid JSON for all supported value types', () => {
    const serialize = createSchemaSerializer(['a', 'b', 'c', 'd']);
    const result = serialize({ a: 'str', b: 123, c: false, d: null });
    expect(() => JSON.parse(result)).not.toThrow();
    expect(JSON.parse(result)).toEqual({ a: 'str', b: 123, c: false, d: null });
  });
});

// ---------------------------------------------------------------------------
// memoizeSerializer
// ---------------------------------------------------------------------------

describe('memoizeSerializer', () => {
  test('returns serialized result', () => {
    const fn = memoizeSerializer(JSON.stringify, v => v.id);
    expect(fn({ id: 1, name: 'Sword' })).toBe('{"id":1,"name":"Sword"}');
  });

  test('calls underlying serializer only once per unique key', () => {
    let callCount = 0;
    const fn = memoizeSerializer(
      v => { callCount++; return JSON.stringify(v); },
      v => v.id
    );
    fn({ id: 5, val: 'a' });
    fn({ id: 5, val: 'a' }); // same key → cached
    expect(callCount).toBe(1);
  });

  test('calls underlying serializer for different keys', () => {
    let callCount = 0;
    const fn = memoizeSerializer(
      v => { callCount++; return JSON.stringify(v); },
      v => v.id
    );
    fn({ id: 1 });
    fn({ id: 2 });
    expect(callCount).toBe(2);
  });

  test('exposes cache reference', () => {
    const fn = memoizeSerializer(JSON.stringify, v => v.k);
    fn({ k: 'x', n: 1 });
    expect(fn.cache.has('x')).toBe(true);
  });

  test('clearCache() resets cache', () => {
    let callCount = 0;
    const fn = memoizeSerializer(
      v => { callCount++; return JSON.stringify(v); },
      v => v.id
    );
    fn({ id: 1 });
    fn.clearCache();
    fn({ id: 1 }); // cache cleared → should call again
    expect(callCount).toBe(2);
  });
});

// ---------------------------------------------------------------------------
// Pre-built serializers
// ---------------------------------------------------------------------------

describe('serializeWebSocketMessage', () => {
  test('serializes type and data fields', () => {
    const result = serializeWebSocketMessage({ type: 'ping', data: { ok: true } });
    const parsed = JSON.parse(result);
    expect(parsed).toEqual({ type: 'ping', data: { ok: true } });
  });
});

describe('serializeChatMessage', () => {
  test('serializes all chat message fields', () => {
    const msg = { type: 'chat', channel: 'local', author: 'Alice', text: 'hi', timestamp: 100 };
    const parsed = JSON.parse(serializeChatMessage(msg));
    expect(parsed).toEqual(msg);
  });
});

describe('serializeMovementMessage', () => {
  test('serializes all movement message fields', () => {
    const msg = { type: 'move', characterId: 7, from: 1, to: 2, direction: 'n' };
    const parsed = JSON.parse(serializeMovementMessage(msg));
    expect(parsed).toEqual(msg);
  });
});
