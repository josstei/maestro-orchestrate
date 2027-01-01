'use strict';

const { describe, it } = require('node:test');
const assert = require('node:assert/strict');

const { createLongMemoryProvider } = require('../../src/memory/longmemory-provider');

describe('LongMemory optional provider', () => {
  it('creates a provider without loading the optional package', () => {
    const provider = createLongMemoryProvider();

    assert.deepEqual(Object.keys(provider).sort(), ['close', 'ingest', 'recall']);
  });

  it('accepts the verified persistent option keys without opening the store', () => {
    const provider = createLongMemoryProvider({
      store: 'sqlite',
      db_path: './longmemory.db',
      tenant_id: 'acme',
      user_id: 'alice',
    });

    assert.equal(typeof provider.ingest, 'function');
    assert.equal(typeof provider.recall, 'function');
    assert.equal(typeof provider.close, 'function');
  });

  it('rejects unknown options instead of forwarding unverified SDK settings', () => {
    assert.throws(
      () => createLongMemoryProvider({ persist: true }),
      /Unsupported LongMemory option/
    );
    assert.throws(
      () => createLongMemoryProvider('sqlite'),
      /options must be an object/
    );
  });

  it('ingests and recalls through the installed longmemory package', async () => {
    const memory = createLongMemoryProvider();

    try {
      await memory.ingest({ user_id: 'alice', text: 'I prefer TypeScript' });
      const result = await memory.recall({ text: 'What language?', mode: 'strict' });

      assert.ok(result && Array.isArray(result.items));
      assert.ok(result.items.length > 0);
      assert.match(JSON.stringify(result), /TypeScript/i);
    } finally {
      await memory.close();
    }
  });

  it('treats close before any operation as a no-op', async () => {
    const memory = createLongMemoryProvider();

    await memory.close();
  });
});
