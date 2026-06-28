/**
 * validate.test.js
 *
 * Unit tests for the pre-flight validation helpers.
 */

'use strict';

const fs = require('fs');
const os = require('os');
const path = require('path');
const { StarForgeError } = require('../src/utils/errors');
const {
  assertDirExists,
  assertDirEmpty,
  assertFileExists,
  assertWritable,
  assertConfigExists,
  loadConfig,
  validateConfig,
  assertRequiredArg,
  assertOneOf,
} = require('../src/utils/validate');

// ── helpers ──────────────────────────────────────────────────────────────────

/** Creates a temp directory and returns its path. */
function tmpDir() {
  return fs.mkdtempSync(path.join(os.tmpdir(), 'sf-test-'));
}

// ─── assertDirExists ─────────────────────────────────────────────────────────

describe('assertDirExists', () => {
  test('does not throw for an existing directory', () => {
    const dir = tmpDir();
    expect(() => assertDirExists(dir)).not.toThrow();
    fs.rmdirSync(dir);
  });

  test('throws ERR_DIR_NOT_FOUND for a missing path', () => {
    expect(() => assertDirExists('/nonexistent/path/xyz')).toThrow(
      expect.objectContaining({ code: 'ERR_DIR_NOT_FOUND' })
    );
  });

  test('throws ERR_DIR_NOT_FOUND when path is a file not a dir', () => {
    const dir = tmpDir();
    const file = path.join(dir, 'file.txt');
    fs.writeFileSync(file, 'hi');
    expect(() => assertDirExists(file, 'MyDir')).toThrow(
      expect.objectContaining({ code: 'ERR_DIR_NOT_FOUND' })
    );
    fs.rmSync(dir, { recursive: true });
  });

  test('error message contains the label', () => {
    let err;
    try { assertDirExists('/bad/path', 'Source dir'); } catch (e) { err = e; }
    expect(err.message).toContain('Source dir');
  });
});

// ─── assertDirEmpty ──────────────────────────────────────────────────────────

describe('assertDirEmpty', () => {
  test('does not throw for a non-existent directory', () => {
    expect(() => assertDirEmpty('/no/such/dir')).not.toThrow();
  });

  test('does not throw for an empty directory', () => {
    const dir = tmpDir();
    expect(() => assertDirEmpty(dir)).not.toThrow();
    fs.rmdirSync(dir);
  });

  test('throws ERR_DIR_NOT_EMPTY for a non-empty directory', () => {
    const dir = tmpDir();
    fs.writeFileSync(path.join(dir, 'file.txt'), 'x');
    expect(() => assertDirEmpty(dir)).toThrow(
      expect.objectContaining({ code: 'ERR_DIR_NOT_EMPTY' })
    );
    fs.rmSync(dir, { recursive: true });
  });

  test('skips check when force=true', () => {
    const dir = tmpDir();
    fs.writeFileSync(path.join(dir, 'file.txt'), 'x');
    expect(() => assertDirEmpty(dir, true)).not.toThrow();
    fs.rmSync(dir, { recursive: true });
  });

  test('error detail lists existing files', () => {
    const dir = tmpDir();
    fs.writeFileSync(path.join(dir, 'alpha.txt'), 'a');
    fs.writeFileSync(path.join(dir, 'beta.txt'), 'b');
    let err;
    try { assertDirEmpty(dir); } catch (e) { err = e; }
    expect(err.detail).toMatch(/alpha\.txt|beta\.txt/);
    fs.rmSync(dir, { recursive: true });
  });
});

// ─── assertFileExists ─────────────────────────────────────────────────────────

describe('assertFileExists', () => {
  test('does not throw for a readable file', () => {
    const dir = tmpDir();
    const file = path.join(dir, 'test.txt');
    fs.writeFileSync(file, 'hi');
    expect(() => assertFileExists(file)).not.toThrow();
    fs.rmSync(dir, { recursive: true });
  });

  test('throws ERR_FILE_NOT_FOUND for a missing file', () => {
    expect(() => assertFileExists('/no/such/file.txt')).toThrow(
      expect.objectContaining({ code: 'ERR_FILE_NOT_FOUND' })
    );
  });
});

// ─── assertConfigExists ──────────────────────────────────────────────────────

describe('assertConfigExists', () => {
  test('throws ERR_NO_CONFIG when starforge.json is missing', () => {
    const dir = tmpDir();
    expect(() => assertConfigExists(dir)).toThrow(
      expect.objectContaining({ code: 'ERR_NO_CONFIG' })
    );
    fs.rmdirSync(dir);
  });

  test('returns the config path when file exists', () => {
    const dir = tmpDir();
    const cfgPath = path.join(dir, 'starforge.json');
    fs.writeFileSync(cfgPath, '{}');
    expect(assertConfigExists(dir)).toBe(cfgPath);
    fs.rmSync(dir, { recursive: true });
  });
});

// ─── loadConfig ───────────────────────────────────────────────────────────────

describe('loadConfig', () => {
  test('parses a valid starforge.json', () => {
    const dir = tmpDir();
    fs.writeFileSync(path.join(dir, 'starforge.json'), JSON.stringify({ name: 'test', version: '1.0.0' }));
    const { config } = loadConfig(dir);
    expect(config.name).toBe('test');
    fs.rmSync(dir, { recursive: true });
  });

  test('throws ERR_CONFIG_PARSE for malformed JSON', () => {
    const dir = tmpDir();
    fs.writeFileSync(path.join(dir, 'starforge.json'), '{ bad json ,,, }');
    expect(() => loadConfig(dir)).toThrow(
      expect.objectContaining({ code: 'ERR_CONFIG_PARSE' })
    );
    fs.rmSync(dir, { recursive: true });
  });

  test('ERR_CONFIG_PARSE includes the parse error detail', () => {
    const dir = tmpDir();
    fs.writeFileSync(path.join(dir, 'starforge.json'), '{ bad }');
    let err;
    try { loadConfig(dir); } catch (e) { err = e; }
    expect(err.detail).toBeTruthy();
    fs.rmSync(dir, { recursive: true });
  });
});

// ─── validateConfig ───────────────────────────────────────────────────────────

describe('validateConfig', () => {
  test('does not throw for a valid config', () => {
    expect(() => validateConfig({ name: 'my-app', version: '1.0.0' }, 'starforge.json')).not.toThrow();
  });

  test('throws ERR_INVALID_CONFIG when name is missing', () => {
    expect(() => validateConfig({ version: '1.0.0' }, 'starforge.json')).toThrow(
      expect.objectContaining({ code: 'ERR_INVALID_CONFIG' })
    );
  });

  test('throws ERR_INVALID_CONFIG when version is missing', () => {
    expect(() => validateConfig({ name: 'app' }, 'starforge.json')).toThrow(
      expect.objectContaining({ code: 'ERR_INVALID_CONFIG' })
    );
  });

  test('throws ERR_INVALID_CONFIG for an invalid name character', () => {
    expect(() => validateConfig({ name: 'my app!', version: '1.0.0' }, 'cf')).toThrow(
      expect.objectContaining({ code: 'ERR_INVALID_CONFIG' })
    );
  });

  test('collects all validation errors in one throw', () => {
    let err;
    try {
      validateConfig({ outputDir: 123 }, 'starforge.json');
    } catch (e) {
      err = e;
    }
    // Both name and version are missing — detail should mention both
    expect(err.detail).toContain('"name"');
    expect(err.detail).toContain('"version"');
  });
});

// ─── assertRequiredArg ────────────────────────────────────────────────────────

describe('assertRequiredArg', () => {
  test('does not throw for a valid string', () => {
    expect(() => assertRequiredArg('my-project', 'project-name', 'init')).not.toThrow();
  });

  test('throws ERR_MISSING_ARGUMENT for undefined', () => {
    expect(() => assertRequiredArg(undefined, 'project-name', 'init')).toThrow(
      expect.objectContaining({ code: 'ERR_MISSING_ARGUMENT' })
    );
  });

  test('throws ERR_MISSING_ARGUMENT for empty string', () => {
    expect(() => assertRequiredArg('   ', 'project-name', 'init')).toThrow(
      expect.objectContaining({ code: 'ERR_MISSING_ARGUMENT' })
    );
  });

  test('hints include the command name', () => {
    let err;
    try { assertRequiredArg(undefined, 'name', 'init'); } catch (e) { err = e; }
    expect(err.hints.some((h) => h.includes('init'))).toBe(true);
  });
});

// ─── assertOneOf ──────────────────────────────────────────────────────────────

describe('assertOneOf', () => {
  test('does not throw for an allowed value', () => {
    expect(() => assertOneOf('library', ['default', 'library', 'cli'], 'template', 'init')).not.toThrow();
  });

  test('throws ERR_INVALID_ARGUMENT for a disallowed value', () => {
    expect(() => assertOneOf('unknown', ['default', 'library'], 'template', 'init')).toThrow(
      expect.objectContaining({ code: 'ERR_INVALID_ARGUMENT' })
    );
  });

  test('error detail lists allowed values', () => {
    let err;
    try { assertOneOf('bad', ['a', 'b'], 'template', 'init'); } catch (e) { err = e; }
    expect(err.detail).toContain('a');
    expect(err.detail).toContain('b');
  });
});
