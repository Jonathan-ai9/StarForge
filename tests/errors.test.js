/**
 * errors.test.js
 *
 * Unit tests for the centralised error formatting utilities.
 */

'use strict';

// Strip ANSI colour codes so assertions stay readable
const stripAnsi = (str) => str.replace(/\x1B\[[0-9;]*m/g, '');

const {
  StarForgeError,
  formatError,
  printWarning,
  printSuccess,
} = require('../src/utils/errors');

// ─── StarForgeError construction ─────────────────────────────────────────────

describe('StarForgeError', () => {
  test('picks up title and hints from the catalog', () => {
    const err = new StarForgeError('ERR_NO_CONFIG');
    expect(err.message).toMatch(/No starforge\.json/);
    expect(err.hints.length).toBeGreaterThan(0);
    expect(err.exitCode).toBe(1);
    expect(err.code).toBe('ERR_NO_CONFIG');
  });

  test('custom message overrides catalog title', () => {
    const err = new StarForgeError('ERR_NO_CONFIG', 'Custom message here');
    expect(err.message).toBe('Custom message here');
  });

  test('options.hints fully replaces catalog hints', () => {
    const err = new StarForgeError('ERR_NO_CONFIG', undefined, {
      hints: ['only this hint'],
    });
    expect(err.hints).toEqual(['only this hint']);
  });

  test('options.extraHints are appended to catalog hints', () => {
    const err = new StarForgeError('ERR_NO_CONFIG', undefined, {
      extraHints: ['bonus hint'],
    });
    const last = err.hints[err.hints.length - 1];
    expect(last).toBe('bonus hint');
  });

  test('options.exitCode overrides catalog exit code', () => {
    const err = new StarForgeError('ERR_NO_CONFIG', undefined, { exitCode: 42 });
    expect(err.exitCode).toBe(42);
  });

  test('stores detail and cause', () => {
    const cause = new Error('original');
    const err = new StarForgeError('ERR_BUILD_FAILED', 'Wrapped', {
      detail: 'some detail',
      cause,
    });
    expect(err.detail).toBe('some detail');
    expect(err.cause).toBe(cause);
  });

  test('falls back to ERR_UNKNOWN for unrecognised code', () => {
    const err = new StarForgeError('ERR_TOTALLY_MADE_UP');
    expect(err.code).toBe('ERR_TOTALLY_MADE_UP');
    // hints come from ERR_UNKNOWN catalog entry
    expect(err.hints.some((h) => /unexpected/i.test(h) || /issue/i.test(h))).toBe(true);
  });
});

// ─── formatError output ───────────────────────────────────────────────────────

describe('formatError', () => {
  test('includes the error title', () => {
    const err = new StarForgeError('ERR_NO_CONFIG', 'Config missing');
    const out = stripAnsi(formatError(err));
    expect(out).toContain('Config missing');
  });

  test('includes the error code', () => {
    const err = new StarForgeError('ERR_NO_CONFIG');
    const out = stripAnsi(formatError(err));
    expect(out).toContain('[ERR_NO_CONFIG]');
  });

  test('includes the detail when provided', () => {
    const err = new StarForgeError('ERR_NO_CONFIG', undefined, {
      detail: 'Looked in: /tmp/project',
    });
    const out = stripAnsi(formatError(err));
    expect(out).toContain('Looked in: /tmp/project');
  });

  test('includes hints under "What to do next"', () => {
    const err = new StarForgeError('ERR_NO_CONFIG');
    const out = stripAnsi(formatError(err));
    expect(out).toContain('What to do next:');
    expect(out).toContain('→');
  });

  test('does not include stack trace unless verbose', () => {
    const err = new StarForgeError('ERR_BUILD_FAILED');
    const out = stripAnsi(formatError(err));
    expect(out).not.toContain('Stack trace:');
  });

  test('includes stack trace when verbose=true', () => {
    const cause = new Error('low-level failure');
    const err = new StarForgeError('ERR_BUILD_FAILED', undefined, { cause });
    const out = stripAnsi(formatError(err, { verbose: true }));
    expect(out).toContain('Stack trace:');
  });

  test('handles a plain Error gracefully', () => {
    const err = new Error('something went wrong');
    const out = stripAnsi(formatError(err));
    expect(out).toContain('unexpected error');
    expect(out).toContain('What to do next:');
  });

  test('does not show [ERR_UNKNOWN] code badge for plain errors', () => {
    const err = new Error('plain');
    const out = stripAnsi(formatError(err));
    // plain errors are not StarForgeError so no code badge
    expect(out).not.toContain('[ERR_');
  });
});

// ─── printWarning and printSuccess ───────────────────────────────────────────

describe('printWarning', () => {
  test('writes to stderr and includes the message', () => {
    const writes = [];
    const spy = jest.spyOn(process.stderr, 'write').mockImplementation((s) => { writes.push(s); return true; });
    printWarning('Heads up', ['fix it']);
    spy.mockRestore();
    const out = stripAnsi(writes.join(''));
    expect(out).toContain('Heads up');
    expect(out).toContain('fix it');
  });
});

describe('printSuccess', () => {
  test('writes to stdout and includes the message', () => {
    const spy = jest.spyOn(console, 'log').mockImplementation(() => {});
    printSuccess('All done!');
    const calls = spy.mock.calls.flat().join(' ');
    spy.mockRestore();
    expect(stripAnsi(calls)).toContain('All done!');
  });
});
