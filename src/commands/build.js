/**
 * build.js — `starforge build`
 *
 * Builds the project in the current working directory.
 * Shows validation errors before doing any work, and wraps
 * unexpected build failures with actionable recovery guidance.
 */

'use strict';

const path = require('path');
const fs = require('fs');
const { StarForgeError } = require('../utils/star-forge-error');
const { printStep, printSuccess, printWarning } = require('../utils/print');
const {
  loadConfig,
  validateConfig,
  assertDirExists,
  assertWritable,
} = require('../utils/validate-helpers');

/**
 * @param {object} opts
 * @param {boolean} opts.verbose  - Print extra diagnostic output
 * @param {boolean} opts.clean    - Remove outputDir before building
 */
async function buildCommand(opts = {}) {
  // ── 1. Load & validate config before touching any files ────────────────
  const { configPath, config } = loadConfig();
  validateConfig(config, configPath);

  const outputDir = path.resolve(process.cwd(), config.outputDir || 'dist');
  const srcDir = path.resolve(process.cwd(), 'src');

  // ── 2. Ensure src/ exists ──────────────────────────────────────────────
  assertDirExists(srcDir, 'Source directory (src/)');

  // ── 3. Ensure outputDir is writable ────────────────────────────────────
  assertWritable(path.dirname(outputDir));

  // ── 4. Optional clean ─────────────────────────────────────────────────
  if (opts.clean && fs.existsSync(outputDir)) {
    printStep(`Cleaning output directory: ${outputDir}`);
    fs.rmSync(outputDir, { recursive: true, force: true });
  }

  fs.mkdirSync(outputDir, { recursive: true });

  // ── 5. Simulate build steps ─────────────────────────────────────────────
  printStep(`Building "${config.name}" v${config.version} …`);
  if (opts.verbose) {
    printStep(`  Template : ${config.template || 'default'}`);
    printStep(`  Source   : ${srcDir}`);
    printStep(`  Output   : ${outputDir}`);
  }

  try {
    const sourceFiles = collectFiles(srcDir);

    if (sourceFiles.length === 0) {
      printWarning('No source files found in src/', [
        'Add .js files to src/ before building',
        'Run `starforge init` to scaffold a starter project',
      ]);
      return;
    }

    for (const file of sourceFiles) {
      const relative = path.relative(srcDir, file);
      if (opts.verbose) printStep(`  Processing: ${relative}`);

      // Copy source → output (real build pipeline would compile here)
      const dest = path.join(outputDir, relative);
      fs.mkdirSync(path.dirname(dest), { recursive: true });
      fs.copyFileSync(file, dest);
    }

    printSuccess(`Build complete — ${sourceFiles.length} file(s) written to ${outputDir}`);
  } catch (err) {
    // Re-wrap OS-level errors with actionable context
    if (err instanceof StarForgeError) throw err;

    if (err.code === 'EACCES' || err.code === 'EPERM') {
      throw new StarForgeError('ERR_PERMISSION_DENIED', `Build failed — cannot write to output directory`, {
        detail: `Path: ${outputDir}\nOS error: ${err.message}`,
        cause: err,
      });
    }

    throw new StarForgeError('ERR_BUILD_FAILED', `Build failed unexpectedly`, {
      detail: err.message,
      cause: err,
      extraHints: ['Run `starforge build --verbose` for more detail'],
    });
  }
}

/**
 * Recursively collect all .js files under a directory.
 * @param {string} dir
 * @returns {string[]}
 */
function collectFiles(dir) {
  const results = [];
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      results.push(...collectFiles(full));
    } else if (entry.isFile() && entry.name.endsWith('.js')) {
      results.push(full);
    }
  }
  return results;
}

module.exports = { buildCommand };
