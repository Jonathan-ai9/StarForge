/**
 * commands.test.js
 *
 * Integration-level tests for the init and build command handlers.
 * Each test runs inside its own temp directory so nothing bleeds between runs.
 */

'use strict';

const fs = require('fs');
const os = require('os');
const path = require('path');
const { StarForgeError } = require('../src/utils/errors');
const { initCommand } = require('../src/commands/init');
const { buildCommand } = require('../src/commands/build');

// ── helpers ──────────────────────────────────────────────────────────────────

function tmpDir() {
  return fs.mkdtempSync(path.join(os.tmpdir(), 'sf-cmd-test-'));
}

/** Change cwd for the duration of a callback, then restore. */
async function withCwd(dir, fn) {
  const orig = process.cwd();
  process.chdir(dir);
  try {
    await fn();
  } finally {
    process.chdir(orig);
  }
}

// Silence printStep / printSuccess / printWarning during tests
beforeAll(() => {
  jest.spyOn(console, 'log').mockImplementation(() => {});
  jest.spyOn(process.stderr, 'write').mockImplementation(() => true);
});
afterAll(() => jest.restoreAllMocks());

// ─── initCommand ──────────────────────────────────────────────────────────────

describe('initCommand', () => {
  test('creates project directory with starforge.json and src/', async () => {
    const base = tmpDir();
    await withCwd(base, async () => {
      await initCommand('my-project', {});
    });
    const projectDir = path.join(base, 'my-project');
    expect(fs.existsSync(projectDir)).toBe(true);
    expect(fs.existsSync(path.join(projectDir, 'starforge.json'))).toBe(true);
    expect(fs.existsSync(path.join(projectDir, 'src', 'index.js'))).toBe(true);
    expect(fs.existsSync(path.join(projectDir, 'README.md'))).toBe(true);
    fs.rmSync(base, { recursive: true });
  });

  test('starforge.json contains the correct project name', async () => {
    const base = tmpDir();
    await withCwd(base, async () => {
      await initCommand('cool-app', {});
    });
    const cfg = JSON.parse(fs.readFileSync(path.join(base, 'cool-app', 'starforge.json'), 'utf8'));
    expect(cfg.name).toBe('cool-app');
    fs.rmSync(base, { recursive: true });
  });

  test('throws ERR_MISSING_ARGUMENT when no name given', async () => {
    await expect(initCommand(undefined, {})).rejects.toMatchObject({
      code: 'ERR_MISSING_ARGUMENT',
    });
  });

  test('throws ERR_INVALID_ARGUMENT for a name with spaces', async () => {
    await expect(initCommand('my project', {})).rejects.toMatchObject({
      code: 'ERR_INVALID_ARGUMENT',
    });
  });

  test('throws ERR_DIR_NOT_EMPTY if directory already has files', async () => {
    const base = tmpDir();
    const existing = path.join(base, 'existing');
    fs.mkdirSync(existing);
    fs.writeFileSync(path.join(existing, 'file.txt'), 'x');

    await withCwd(base, async () => {
      await expect(initCommand('existing', {})).rejects.toMatchObject({
        code: 'ERR_DIR_NOT_EMPTY',
      });
    });
    fs.rmSync(base, { recursive: true });
  });

  test('--force flag overwrites a non-empty directory', async () => {
    const base = tmpDir();
    const existing = path.join(base, 'existing');
    fs.mkdirSync(existing);
    fs.writeFileSync(path.join(existing, 'old.txt'), 'old content');

    await withCwd(base, async () => {
      await expect(initCommand('existing', { force: true })).resolves.not.toThrow();
    });
    expect(fs.existsSync(path.join(existing, 'starforge.json'))).toBe(true);
    fs.rmSync(base, { recursive: true });
  });

  test('error hints include a --force suggestion when dir is not empty', async () => {
    const base = tmpDir();
    const existing = path.join(base, 'notempty');
    fs.mkdirSync(existing);
    fs.writeFileSync(path.join(existing, 'x.txt'), 'x');

    let err;
    await withCwd(base, async () => {
      try { await initCommand('notempty', {}); } catch (e) { err = e; }
    });
    expect(err.hints.some((h) => h.includes('--force'))).toBe(true);
    fs.rmSync(base, { recursive: true });
  });
});

// ─── buildCommand ─────────────────────────────────────────────────────────────

describe('buildCommand', () => {
  /** Creates a minimal valid project in base/name and returns its path. */
  function makeProject(base, name = 'my-app') {
    const dir = path.join(base, name);
    fs.mkdirSync(path.join(dir, 'src'), { recursive: true });
    fs.writeFileSync(
      path.join(dir, 'starforge.json'),
      JSON.stringify({ name, version: '1.0.0', outputDir: 'dist' })
    );
    fs.writeFileSync(path.join(dir, 'src', 'index.js'), 'console.log("hi");');
    return dir;
  }

  test('builds successfully and produces dist/ output', async () => {
    const base = tmpDir();
    const projectDir = makeProject(base);
    await withCwd(projectDir, async () => {
      await buildCommand({});
    });
    expect(fs.existsSync(path.join(projectDir, 'dist', 'index.js'))).toBe(true);
    fs.rmSync(base, { recursive: true });
  });

  test('--clean removes dist/ before building', async () => {
    const base = tmpDir();
    const projectDir = makeProject(base);
    // Create a stale file
    fs.mkdirSync(path.join(projectDir, 'dist'), { recursive: true });
    fs.writeFileSync(path.join(projectDir, 'dist', 'stale.js'), 'old');

    await withCwd(projectDir, async () => {
      await buildCommand({ clean: true });
    });
    expect(fs.existsSync(path.join(projectDir, 'dist', 'stale.js'))).toBe(false);
    expect(fs.existsSync(path.join(projectDir, 'dist', 'index.js'))).toBe(true);
    fs.rmSync(base, { recursive: true });
  });

  test('throws ERR_NO_CONFIG when starforge.json is missing', async () => {
    const dir = tmpDir();
    await withCwd(dir, async () => {
      await expect(buildCommand({})).rejects.toMatchObject({ code: 'ERR_NO_CONFIG' });
    });
    fs.rmdirSync(dir);
  });

  test('throws ERR_INVALID_CONFIG for a config with missing name', async () => {
    const dir = tmpDir();
    fs.mkdirSync(path.join(dir, 'src'), { recursive: true });
    fs.writeFileSync(
      path.join(dir, 'starforge.json'),
      JSON.stringify({ version: '1.0.0' }) // missing name
    );

    await withCwd(dir, async () => {
      await expect(buildCommand({})).rejects.toMatchObject({ code: 'ERR_INVALID_CONFIG' });
    });
    fs.rmSync(dir, { recursive: true });
  });

  test('throws ERR_DIR_NOT_FOUND when src/ is missing', async () => {
    const dir = tmpDir();
    fs.writeFileSync(
      path.join(dir, 'starforge.json'),
      JSON.stringify({ name: 'no-src', version: '1.0.0' })
    );
    // no src/ directory

    await withCwd(dir, async () => {
      await expect(buildCommand({})).rejects.toMatchObject({ code: 'ERR_DIR_NOT_FOUND' });
    });
    fs.rmSync(dir, { recursive: true });
  });

  test('ERR_NO_CONFIG hints include `starforge init` suggestion', async () => {
    const dir = tmpDir();
    let err;
    await withCwd(dir, async () => {
      try { await buildCommand({}); } catch (e) { err = e; }
    });
    expect(err.hints.some((h) => h.includes('starforge init'))).toBe(true);
    fs.rmdirSync(dir);
  });
});
