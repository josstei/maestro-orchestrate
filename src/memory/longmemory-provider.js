'use strict';

/**
 * Optional LongMemory provider.
 *
 * This module is a thin, opt-in adapter over the official `longmemory` npm
 * package (Apache-2.0, ESM only, Node.js >= 20). Nothing from the package is
 * loaded until an operation is first used, so hosts that never opt in pay no
 * startup cost and keep their existing memory behavior.
 *
 * Runtime setup:
 *   - Node.js >= 20.
 *   - `longmemory` is declared in optionalDependencies and is installed by
 *     `npm install` (or explicitly with `npm install longmemory@^2.1.6`).
 *   - The default in-memory store needs no service, database, or credentials.
 *
 * In-memory usage:
 *   const { createLongMemoryProvider } = require('./src/memory/longmemory-provider');
 *   const memory = createLongMemoryProvider();
 *   await memory.ingest({ user_id: 'alice', text: 'I prefer TypeScript' });
 *   const result = await memory.recall({ text: 'What language?', mode: 'strict' });
 *   await memory.close();
 *
 * Persistent form:
 *   createLongMemoryProvider({
 *     store: 'sqlite',
 *     db_path: './longmemory.db',
 *     tenant_id: 'acme',
 *     user_id: 'alice',
 *   });
 * SQLite persistence requires longmemory's native SQLite bindings to be
 * present in the installed package.
 *
 * Only the verified SDK surface is exposed here: createMemory, ingest, recall,
 * and close. Unknown option keys are rejected instead of being forwarded.
 */

const SUPPORTED_OPTIONS = new Set(['store', 'db_path', 'tenant_id', 'user_id']);

function validateOptions(options) {
  if (options === undefined) {
    return {};
  }
  if (options === null || typeof options !== 'object' || Array.isArray(options)) {
    throw new TypeError('LongMemory options must be an object');
  }

  const unsupported = Object.keys(options).filter((key) => !SUPPORTED_OPTIONS.has(key));
  if (unsupported.length > 0) {
    throw new TypeError(`Unsupported LongMemory option(s): ${unsupported.join(', ')}`);
  }

  return { ...options };
}

/**
 * Creates a lazy LongMemory provider.
 *
 * @param {object} [options] - Verified createMemory options: store, db_path,
 *   tenant_id and user_id. Omit for the in-memory store.
 * @returns {{ ingest: Function, recall: Function, close: Function }}
 */
function createLongMemoryProvider(options) {
  const memoryOptions = validateOptions(options);
  let memoryPromise = null;

  function loadMemory() {
    if (!memoryPromise) {
      memoryPromise = import('longmemory')
        .then(({ createMemory }) => (
          Object.keys(memoryOptions).length === 0
            ? createMemory()
            : createMemory(memoryOptions)
        ))
        .catch((error) => {
          memoryPromise = null;
          if (
            error
            && error.code === 'ERR_MODULE_NOT_FOUND'
            && /['"]longmemory['"]/.test(error.message)
          ) {
            throw new Error(
              "The optional 'longmemory' package is not installed. "
                + 'Install it with `npm install longmemory@^2.1.6` (Node.js >= 20) '
                + 'before using the LongMemory provider.',
              { cause: error }
            );
          }
          throw error;
        });
    }
    return memoryPromise;
  }

  return {
    ingest(record) {
      return loadMemory().then((memory) => memory.ingest(record));
    },

    recall(query) {
      return loadMemory().then((memory) => memory.recall(query));
    },

    async close() {
      if (!memoryPromise) {
        return;
      }
      const memory = await memoryPromise;
      await memory.close();
      memoryPromise = null;
    },
  };
}

module.exports = { createLongMemoryProvider };
