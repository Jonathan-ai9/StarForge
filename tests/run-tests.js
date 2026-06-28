/**
 * run-tests.js
 *
 * Zero-dependency test runner for StarForge.
 * Uses only Node.js built-ins: assert, fs, os, path, child_process.
 *
 * Run with:   node tests/run-tests.js
 *
 * Exit codes:
 *   0  all tests passed
 *   1  one or more tests failed
 */

'use strict';

const assert = require('assert');
const fs     = require('fs');
const os     = require('os');
const path   = require('path');

// ─── Tiny test harness ────────────────────────────────────────────────────────

let passed = 0;
let failed = 0;
const failures = [];

function test(name, fn) {
  try {
    const result = fn();
    if (result && typeof result.then === 'function') {
      // async — we'll handle at runner level
      return result.then(() => {
        passed++;
        process.stdout.write(`  ${green('✔')}  ${name}\n`);
      }).catch((err) => {
        failed++;
        failures.push({ name, err });
        process.stdout.write(`  ${red('✖')}  ${name}\n`);
        process.stdout.write(`       ${err.message}\n`);
      });
    }
    passed++;
    process.stdout.write(`  ${green('✔')}  ${name}\n`);
  } catch (err) {
    failed++;
    failures.push({ name, err });
    process.stdout.write(`  ${red('✖')}  ${name}\n`);
    process.stdout.write(`       ${err.message}\n`);
  }
}

function describe(suite, fn) {
  process.stdout.write(`\n${bold(suite)}\n`);
  fn();
}

// ANSI helpers (no chalk needed)
const green  = (s) => `\x1b[32m${s}\x1b[0m`;
const red    = (s) => `\x1b[31m${s}\x1b[0m`;
const yellow = (s) => `\x1b[33m${s}\x1b[0m`;
const bold   = (s) => `\x1b[1m${s}\x1b[0m`;

// ─── Helpers ──────────────────────────────────────────────────────────────────

function tmpDir() {
  return fs.mkdtempSync(path.join(os.tmpdir(), 'sf-test-'));
}

function throws(fn, check) {
  let threw = false;
  try { fn(); } catch (err) {
    threw = true;
    if (check) check(err);
  }
  if (!threw) throw new assert.AssertionError({ message: 'Expected function to throw' });
}

async function throwsAsync(fn, check) {
  let threw = false;
  try { await fn(); } catch (err) {
    threw = true;
    if (check) check(err);
  }
  if (!threw) throw new assert.AssertionError({ message: 'Expected async function to throw' });
}

// ─── Modules under test (zero third-party deps) ───────────────────────────────

const { ERROR_CATALOG }    = require('../src/utils/error-catalog');
const { StarForgeError }   = require('../src/utils/star-forge-error');
const { formatError }      = require('../src/utils/format-error');
const {
  assertDirExists,
  assertDirEmpty,
  assertFileExists,
  assertConfigExists,
  loadConfig,
  validateConfig,
  assertRequiredArg,
  assertOneOf,
} = require('../src/utils/validate-helpers');

// Command handlers — these only use built-in fs/path too;
// chalk/commander are only loaded at the bin entry point.
const { initCommand }  = require('../src/commands/init');
const { buildCommand } = require('../src/commands/build');

// Silence all console output from commands during tests
const noop = () => {};
const origLog   = console.log;
const origWrite = process.stderr.write.bind(process.stderr);
console.log            = noop;
process.stderr.write   = () => true;

// ═══════════════════════════════════════════════════════════════════════════════
// SUITE 1 — StarForgeError
// ═══════════════════════════════════════════════════════════════════════════════

describe('StarForgeError', () => {
  test('picks up title and hints from catalog', () => {
    const err = new StarForgeError('ERR_NO_CONFIG');
    assert.match(err.message, /starforge\.json/i);
    assert.ok(err.hints.length > 0);
    assert.strictEqual(err.exitCode, 1);
    assert.strictEqual(err.code, 'ERR_NO_CONFIG');
  });

  test('custom message overrides catalog title', () => {
    const err = new StarForgeError('ERR_NO_CONFIG', 'Custom message');
    assert.strictEqual(err.message, 'Custom message');
  });

  test('options.hints replaces catalog hints entirely', () => {
    const err = new StarForgeError('ERR_NO_CONFIG', undefined, { hints: ['only this'] });
    assert.deepStrictEqual(err.hints, ['only this']);
  });

  test('options.extraHints are appended to catalog hints', () => {
    const err = new StarForgeError('ERR_NO_CONFIG', undefined, { extraHints: ['bonus'] });
    assert.strictEqual(err.hints[err.hints.length - 1], 'bonus');
  });

  test('options.exitCode overrides catalog exit code', () => {
    const err = new StarForgeError('ERR_NO_CONFIG', undefined, { exitCode: 42 });
    assert.strictEqual(err.exitCode, 42);
  });

  test('stores detail and cause', () => {
    const cause = new Error('root');
    const err   = new StarForgeError('ERR_BUILD_FAILED', 'Wrapped', { detail: 'some detail', cause });
    assert.strictEqual(err.detail, 'some detail');
    assert.strictEqual(err.cause, cause);
  });

  test('falls back to ERR_UNKNOWN hints for unrecognised code', () => {
    const err = new StarForgeError('ERR_TOTALLY_MADE_UP');
    // hints from ERR_UNKNOWN catalog
    assert.ok(err.hints.some((h) => /unexpected|issue/i.test(h)));
  });

  test('name property is StarForgeError', () => {
    const err = new StarForgeError('ERR_NO_CONFIG');
    assert.strictEqual(err.name, 'StarForgeError');
  });

  test('instanceof Error is true', () => {
    const err = new StarForgeError('ERR_NO_CONFIG');
    assert.ok(err instanceof Error);
  });
});

// ═══════════════════════════════════════════════════════════════════════════════
// SUITE 2 — formatError (plain text, no chalk)
// ═══════════════════════════════════════════════════════════════════════════════

describe('formatError', () => {
  test('includes the error title', () => {
    const err = new StarForgeError('ERR_NO_CONFIG', 'Config missing');
    assert.ok(formatError(err).includes('Config missing'));
  });

  test('includes the error code badge', () => {
    const err = new StarForgeError('ERR_NO_CONFIG');
    assert.ok(formatError(err).includes('[ERR_NO_CONFIG]'));
  });

  test('includes detail when provided', () => {
    const err = new StarForgeError('ERR_NO_CONFIG', undefined, { detail: 'Looked in: /tmp' });
    assert.ok(formatError(err).includes('Looked in: /tmp'));
  });

  test('includes "What to do next" section', () => {
    const err = new StarForgeError('ERR_NO_CONFIG');
    assert.ok(formatError(err).includes('What to do next:'));
  });

  test('includes hint arrows', () => {
    const err = new StarForgeError('ERR_NO_CONFIG');
    assert.ok(formatError(err).includes('→'));
  });

  test('does not include stack trace unless verbose', () => {
    const err = new StarForgeError('ERR_BUILD_FAILED');
    assert.ok(!formatError(err).includes('Stack trace:'));
  });

  test('includes stack trace when verbose=true', () => {
    const cause = new Error('low-level failure');
    const err   = new StarForgeError('ERR_BUILD_FAILED', undefined, { cause });
    assert.ok(formatError(err, { verbose: true }).includes('Stack trace:'));
  });

  test('handles a plain Error gracefully', () => {
    const err = new Error('something went wrong');
    const out = formatError(err);
    assert.ok(out.includes('unexpected'));
    assert.ok(out.includes('What to do next:'));
  });

  test('does not show [ERR_ code badge for plain errors', () => {
    const err = new Error('plain');
    assert.ok(!formatError(err).includes('[ERR_'));
  });

  test('applies style callbacks when provided', () => {
    const err = new StarForgeError('ERR_NO_CONFIG', 'Styled');
    let boldCalled = false;
    const out = formatError(err, { style: { bold: (s) => { boldCalled = true; return s; }, dim: (s) => s, red: (s) => s, yellow: (s) => s, cyan: (s) => s } });
    assert.ok(boldCalled);
    assert.ok(out.includes('Styled'));
  });
});

// ═══════════════════════════════════════════════════════════════════════════════
// SUITE 3 — ERROR_CATALOG completeness
// ═══════════════════════════════════════════════════════════════════════════════

describe('ERROR_CATALOG', () => {
  const REQUIRED_CODES = [
    'ERR_NO_CONFIG', 'ERR_INVALID_CONFIG', 'ERR_CONFIG_PARSE',
    'ERR_DIR_NOT_EMPTY', 'ERR_DIR_NOT_FOUND', 'ERR_FILE_NOT_FOUND',
    'ERR_PERMISSION_DENIED', 'ERR_NETWORK', 'ERR_TEMPLATE_NOT_FOUND',
    'ERR_BUILD_FAILED', 'ERR_DEP_MISSING', 'ERR_INVALID_ARGUMENT',
    'ERR_MISSING_ARGUMENT', 'ERR_UNKNOWN',
  ];

  for (const code of REQUIRED_CODES) {
    test(`catalog contains ${code}`, () => {
      assert.ok(ERROR_CATALOG[code], `Missing catalog entry: ${code}`);
    });
    test(`${code} has a non-empty title`, () => {
      assert.ok(typeof ERROR_CATALOG[code].title === 'string' && ERROR_CATALOG[code].title.length > 0);
    });
    test(`${code} has at least one hint`, () => {
      assert.ok(Array.isArray(ERROR_CATALOG[code].hints) && ERROR_CATALOG[code].hints.length > 0);
    });
    test(`${code} has a numeric exitCode`, () => {
      assert.ok(typeof ERROR_CATALOG[code].exitCode === 'number');
    });
  }
});

// ═══════════════════════════════════════════════════════════════════════════════
// SUITE 4 — validate-helpers
// ═══════════════════════════════════════════════════════════════════════════════

describe('assertDirExists', () => {
  test('passes for an existing directory', () => {
    const dir = tmpDir();
    assertDirExists(dir); // should not throw
    fs.rmdirSync(dir);
  });

  test('throws ERR_DIR_NOT_FOUND for a missing path', () => {
    throws(() => assertDirExists('/nonexistent/xyz/abc'),
      (e) => assert.strictEqual(e.code, 'ERR_DIR_NOT_FOUND'));
  });

  test('throws ERR_DIR_NOT_FOUND when path is a file', () => {
    const dir  = tmpDir();
    const file = path.join(dir, 'f.txt');
    fs.writeFileSync(file, 'hi');
    throws(() => assertDirExists(file, 'MyDir'),
      (e) => assert.strictEqual(e.code, 'ERR_DIR_NOT_FOUND'));
    fs.rmSync(dir, { recursive: true });
  });

  test('error message contains the label', () => {
    throws(() => assertDirExists('/bad', 'Source dir'),
      (e) => assert.ok(e.message.includes('Source dir')));
  });
});

describe('assertDirEmpty', () => {
  test('passes for a non-existent directory', () => {
    assertDirEmpty('/no/such/dir'); // should not throw
  });

  test('passes for an empty directory', () => {
    const dir = tmpDir();
    assertDirEmpty(dir);
    fs.rmdirSync(dir);
  });

  test('throws ERR_DIR_NOT_EMPTY for a non-empty directory', () => {
    const dir = tmpDir();
    fs.writeFileSync(path.join(dir, 'f.txt'), 'x');
    throws(() => assertDirEmpty(dir),
      (e) => assert.strictEqual(e.code, 'ERR_DIR_NOT_EMPTY'));
    fs.rmSync(dir, { recursive: true });
  });

  test('skips check when force=true', () => {
    const dir = tmpDir();
    fs.writeFileSync(path.join(dir, 'f.txt'), 'x');
    assertDirEmpty(dir, true); // should not throw
    fs.rmSync(dir, { recursive: true });
  });

  test('error detail lists existing files', () => {
    const dir = tmpDir();
    fs.writeFileSync(path.join(dir, 'alpha.txt'), 'a');
    fs.writeFileSync(path.join(dir, 'beta.txt'), 'b');
    throws(() => assertDirEmpty(dir),
      (e) => assert.ok(/alpha\.txt|beta\.txt/.test(e.detail)));
    fs.rmSync(dir, { recursive: true });
  });

  test('hints include --force suggestion', () => {
    const dir = tmpDir();
    fs.writeFileSync(path.join(dir, 'x.txt'), 'x');
    throws(() => assertDirEmpty(dir),
      (e) => assert.ok(e.hints.some((h) => h.includes('--force'))));
    fs.rmSync(dir, { recursive: true });
  });
});

describe('assertFileExists', () => {
  test('passes for a readable file', () => {
    const dir  = tmpDir();
    const file = path.join(dir, 't.txt');
    fs.writeFileSync(file, 'hi');
    assertFileExists(file); // should not throw
    fs.rmSync(dir, { recursive: true });
  });

  test('throws ERR_FILE_NOT_FOUND for a missing file', () => {
    throws(() => assertFileExists('/no/such/file.txt'),
      (e) => assert.strictEqual(e.code, 'ERR_FILE_NOT_FOUND'));
  });
});

describe('assertConfigExists', () => {
  test('throws ERR_NO_CONFIG when starforge.json is absent', () => {
    const dir = tmpDir();
    throws(() => assertConfigExists(dir),
      (e) => assert.strictEqual(e.code, 'ERR_NO_CONFIG'));
    fs.rmdirSync(dir);
  });

  test('returns the config path when file exists', () => {
    const dir     = tmpDir();
    const cfgPath = path.join(dir, 'starforge.json');
    fs.writeFileSync(cfgPath, '{}');
    assert.strictEqual(assertConfigExists(dir), cfgPath);
    fs.rmSync(dir, { recursive: true });
  });
});

describe('loadConfig', () => {
  test('parses a valid starforge.json', () => {
    const dir = tmpDir();
    fs.writeFileSync(path.join(dir, 'starforge.json'), JSON.stringify({ name: 'test', version: '1.0.0' }));
    const { config } = loadConfig(dir);
    assert.strictEqual(config.name, 'test');
    fs.rmSync(dir, { recursive: true });
  });

  test('throws ERR_CONFIG_PARSE for malformed JSON', () => {
    const dir = tmpDir();
    fs.writeFileSync(path.join(dir, 'starforge.json'), '{ bad json ,,, }');
    throws(() => loadConfig(dir),
      (e) => assert.strictEqual(e.code, 'ERR_CONFIG_PARSE'));
    fs.rmSync(dir, { recursive: true });
  });

  test('ERR_CONFIG_PARSE includes parse error detail', () => {
    const dir = tmpDir();
    fs.writeFileSync(path.join(dir, 'starforge.json'), '{ bad }');
    throws(() => loadConfig(dir),
      (e) => assert.ok(e.detail && e.detail.length > 0));
    fs.rmSync(dir, { recursive: true });
  });
});

describe('validateConfig', () => {
  test('passes for a valid config', () => {
    validateConfig({ name: 'my-app', version: '1.0.0' }, 'starforge.json');
  });

  test('throws ERR_INVALID_CONFIG when name is missing', () => {
    throws(() => validateConfig({ version: '1.0.0' }, 'starforge.json'),
      (e) => assert.strictEqual(e.code, 'ERR_INVALID_CONFIG'));
  });

  test('throws ERR_INVALID_CONFIG when version is missing', () => {
    throws(() => validateConfig({ name: 'app' }, 'starforge.json'),
      (e) => assert.strictEqual(e.code, 'ERR_INVALID_CONFIG'));
  });

  test('throws ERR_INVALID_CONFIG for an invalid name character', () => {
    throws(() => validateConfig({ name: 'my app!', version: '1.0.0' }, 'cf'),
      (e) => assert.strictEqual(e.code, 'ERR_INVALID_CONFIG'));
  });

  test('collects all validation errors in one throw', () => {
    throws(() => validateConfig({ outputDir: 123 }, 'starforge.json'),
      (e) => {
        assert.ok(e.detail.includes('"name"'));
        assert.ok(e.detail.includes('"version"'));
      });
  });
});

describe('assertRequiredArg', () => {
  test('passes for a valid string', () => {
    assertRequiredArg('my-project', 'project-name', 'init');
  });

  test('throws ERR_MISSING_ARGUMENT for undefined', () => {
    throws(() => assertRequiredArg(undefined, 'project-name', 'init'),
      (e) => assert.strictEqual(e.code, 'ERR_MISSING_ARGUMENT'));
  });

  test('throws ERR_MISSING_ARGUMENT for blank string', () => {
    throws(() => assertRequiredArg('   ', 'project-name', 'init'),
      (e) => assert.strictEqual(e.code, 'ERR_MISSING_ARGUMENT'));
  });

  test('hints include the command name', () => {
    throws(() => assertRequiredArg(undefined, 'name', 'init'),
      (e) => assert.ok(e.hints.some((h) => h.includes('init'))));
  });
});

describe('assertOneOf', () => {
  test('passes for an allowed value', () => {
    assertOneOf('library', ['default', 'library', 'cli'], 'template', 'init');
  });

  test('throws ERR_INVALID_ARGUMENT for a disallowed value', () => {
    throws(() => assertOneOf('unknown', ['default', 'library'], 'template', 'init'),
      (e) => assert.strictEqual(e.code, 'ERR_INVALID_ARGUMENT'));
  });

  test('error detail lists allowed values', () => {
    throws(() => assertOneOf('bad', ['a', 'b'], 'template', 'init'),
      (e) => { assert.ok(e.detail.includes('a')); assert.ok(e.detail.includes('b')); });
  });
});

// ═══════════════════════════════════════════════════════════════════════════════
// SUITE 5 — initCommand
// ═══════════════════════════════════════════════════════════════════════════════

async function withCwd(dir, fn) {
  const orig = process.cwd();
  process.chdir(dir);
  try { await fn(); } finally { process.chdir(orig); }
}

describe('initCommand', () => {
  test('creates project dir with starforge.json and src/', async () => {
    const base = tmpDir();
    await withCwd(base, () => initCommand('my-project', {}));
    const proj = path.join(base, 'my-project');
    assert.ok(fs.existsSync(proj));
    assert.ok(fs.existsSync(path.join(proj, 'starforge.json')));
    assert.ok(fs.existsSync(path.join(proj, 'src', 'index.js')));
    assert.ok(fs.existsSync(path.join(proj, 'README.md')));
    fs.rmSync(base, { recursive: true });
  });

  test('starforge.json contains the correct project name', async () => {
    const base = tmpDir();
    await withCwd(base, () => initCommand('cool-app', {}));
    const cfg = JSON.parse(fs.readFileSync(path.join(base, 'cool-app', 'starforge.json'), 'utf8'));
    assert.strictEqual(cfg.name, 'cool-app');
    fs.rmSync(base, { recursive: true });
  });

  test('throws ERR_MISSING_ARGUMENT when no name given', async () => {
    await throwsAsync(() => initCommand(undefined, {}),
      (e) => assert.strictEqual(e.code, 'ERR_MISSING_ARGUMENT'));
  });

  test('throws ERR_INVALID_ARGUMENT for a name with spaces', async () => {
    await throwsAsync(() => initCommand('my project', {}),
      (e) => assert.strictEqual(e.code, 'ERR_INVALID_ARGUMENT'));
  });

  test('throws ERR_DIR_NOT_EMPTY if directory already has files', async () => {
    const base     = tmpDir();
    const existing = path.join(base, 'existing');
    fs.mkdirSync(existing);
    fs.writeFileSync(path.join(existing, 'f.txt'), 'x');
    await withCwd(base, () =>
      throwsAsync(() => initCommand('existing', {}),
        (e) => assert.strictEqual(e.code, 'ERR_DIR_NOT_EMPTY'))
    );
    fs.rmSync(base, { recursive: true });
  });

  test('--force flag overwrites a non-empty directory', async () => {
    const base     = tmpDir();
    const existing = path.join(base, 'existing');
    fs.mkdirSync(existing);
    fs.writeFileSync(path.join(existing, 'old.txt'), 'old');
    await withCwd(base, () => initCommand('existing', { force: true }));
    assert.ok(fs.existsSync(path.join(existing, 'starforge.json')));
    fs.rmSync(base, { recursive: true });
  });

  test('ERR_DIR_NOT_EMPTY hints include --force suggestion', async () => {
    const base = tmpDir();
    const dir  = path.join(base, 'notempty');
    fs.mkdirSync(dir);
    fs.writeFileSync(path.join(dir, 'x.txt'), 'x');
    await withCwd(base, () =>
      throwsAsync(() => initCommand('notempty', {}),
        (e) => assert.ok(e.hints.some((h) => h.includes('--force'))))
    );
    fs.rmSync(base, { recursive: true });
  });
});

// ═══════════════════════════════════════════════════════════════════════════════
// SUITE 6 — buildCommand
// ═══════════════════════════════════════════════════════════════════════════════

function makeProject(base, name = 'my-app') {
  const dir = path.join(base, name);
  fs.mkdirSync(path.join(dir, 'src'), { recursive: true });
  fs.writeFileSync(path.join(dir, 'starforge.json'),
    JSON.stringify({ name, version: '1.0.0', outputDir: 'dist' }));
  fs.writeFileSync(path.join(dir, 'src', 'index.js'), 'console.log("hi");');
  return dir;
}

describe('buildCommand', () => {
  test('builds successfully and produces dist/ output', async () => {
    const base = tmpDir();
    const proj = makeProject(base);
    await withCwd(proj, () => buildCommand({}));
    assert.ok(fs.existsSync(path.join(proj, 'dist', 'index.js')));
    fs.rmSync(base, { recursive: true });
  });

  test('--clean removes stale files before building', async () => {
    const base = tmpDir();
    const proj = makeProject(base);
    fs.mkdirSync(path.join(proj, 'dist'), { recursive: true });
    fs.writeFileSync(path.join(proj, 'dist', 'stale.js'), 'old');
    await withCwd(proj, () => buildCommand({ clean: true }));
    assert.ok(!fs.existsSync(path.join(proj, 'dist', 'stale.js')));
    assert.ok( fs.existsSync(path.join(proj, 'dist', 'index.js')));
    fs.rmSync(base, { recursive: true });
  });

  test('throws ERR_NO_CONFIG when starforge.json is missing', async () => {
    const dir = tmpDir();
    await withCwd(dir, () =>
      throwsAsync(() => buildCommand({}),
        (e) => assert.strictEqual(e.code, 'ERR_NO_CONFIG'))
    );
    fs.rmdirSync(dir);
  });

  test('throws ERR_INVALID_CONFIG for a config with missing name', async () => {
    const dir = tmpDir();
    fs.mkdirSync(path.join(dir, 'src'), { recursive: true });
    fs.writeFileSync(path.join(dir, 'starforge.json'), JSON.stringify({ version: '1.0.0' }));
    await withCwd(dir, () =>
      throwsAsync(() => buildCommand({}),
        (e) => assert.strictEqual(e.code, 'ERR_INVALID_CONFIG'))
    );
    fs.rmSync(dir, { recursive: true });
  });

  test('throws ERR_DIR_NOT_FOUND when src/ is missing', async () => {
    const dir = tmpDir();
    fs.writeFileSync(path.join(dir, 'starforge.json'),
      JSON.stringify({ name: 'no-src', version: '1.0.0' }));
    await withCwd(dir, () =>
      throwsAsync(() => buildCommand({}),
        (e) => assert.strictEqual(e.code, 'ERR_DIR_NOT_FOUND'))
    );
    fs.rmSync(dir, { recursive: true });
  });

  test('ERR_NO_CONFIG hints include `starforge init` suggestion', async () => {
    const dir = tmpDir();
    await withCwd(dir, () =>
      throwsAsync(() => buildCommand({}),
        (e) => assert.ok(e.hints.some((h) => h.includes('starforge init'))))
    );
    fs.rmdirSync(dir);
  });
});

// ═══════════════════════════════════════════════════════════════════════════════
// Run all collected async tests and print summary
// ═══════════════════════════════════════════════════════════════════════════════

// Give all async tests a moment to settle
setImmediate(async () => {
  // Wait a tick so async test() promises have been created
  await new Promise((r) => setTimeout(r, 2000));

  console.log = origLog;

  process.stdout.write('\n');
  if (failed === 0) {
    process.stdout.write(`${green('✔')} ${bold(`All ${passed} tests passed`)}\n\n`);
    process.exit(0);
  } else {
    process.stdout.write(`${red('✖')} ${bold(`${failed} test(s) failed`)}, ${passed} passed\n\n`);
    for (const { name, err } of failures) {
      process.stdout.write(`  ${red('FAIL')} ${name}\n`);
      process.stdout.write(`       ${err.stack || err.message}\n\n`);
    }
    process.exit(1);
  }
});
