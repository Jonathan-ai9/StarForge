/**
 * init.js — `starforge init [name]`
 *
 * Scaffolds a new StarForge project directory.
 * Demonstrates pre-flight validation with clear error messages before
 * anything is written to disk.
 */

'use strict';

const path = require('path');
const fs = require('fs');
const { StarForgeError } = require('../utils/star-forge-error');
const { printStep, printSuccess, printWarning } = require('../utils/print');
const {
  assertDirEmpty,
  assertWritable,
  assertRequiredArg,
} = require('../utils/validate-helpers');

/**
 * Default project template written to disk.
 */
const DEFAULT_CONFIG = (name) => ({
  name,
  version: '0.1.0',
  template: 'default',
  outputDir: 'dist',
  scripts: {
    build: 'starforge build',
    clean: 'starforge clean',
  },
});

/**
 * @param {string|undefined} name   - Project name (CLI argument)
 * @param {object}           opts   - Commander option values
 * @param {boolean}          opts.force   - Overwrite non-empty directory
 * @param {string}           opts.template - Template to use
 */
async function initCommand(name, opts = {}) {
  // ── 1. Validate the project name argument ──────────────────────────────
  assertRequiredArg(name, 'project-name', 'init');

  const safeName = name.trim();

  if (!/^[a-z0-9-_]+$/i.test(safeName)) {
    throw new StarForgeError(
      'ERR_INVALID_ARGUMENT',
      `Project name "${safeName}" contains invalid characters`,
      {
        detail: 'Only letters, numbers, hyphens (-) and underscores (_) are allowed',
        hints: [
          `Try renaming it: starforge init ${safeName.replace(/[^a-z0-9-_]/gi, '-')}`,
          'Run `starforge init --help` for usage',
        ],
      }
    );
  }

  // ── 2. Resolve target directory and validate filesystem state ──────────
  const targetDir = path.resolve(process.cwd(), safeName);

  assertDirEmpty(targetDir, opts.force);
  assertWritable(path.dirname(targetDir));

  // ── 3. Warn if the requested template is non-default ──────────────────
  const supportedTemplates = ['default', 'library', 'cli'];
  const template = opts.template || 'default';

  if (!supportedTemplates.includes(template)) {
    printWarning(
      `Unknown template "${template}" — falling back to "default"`,
      [
        `Available templates: ${supportedTemplates.join(', ')}`,
        'Run `starforge list-templates` to see the full list',
      ]
    );
  }

  // ── 4. Create project structure ────────────────────────────────────────
  printStep(`Creating project directory: ${targetDir}`);
  fs.mkdirSync(targetDir, { recursive: true });

  printStep('Writing starforge.json …');
  const config = DEFAULT_CONFIG(safeName);
  if (supportedTemplates.includes(template)) config.template = template;

  fs.writeFileSync(
    path.join(targetDir, 'starforge.json'),
    JSON.stringify(config, null, 2) + '\n'
  );

  printStep('Creating src/ directory …');
  fs.mkdirSync(path.join(targetDir, 'src'), { recursive: true });
  fs.writeFileSync(
    path.join(targetDir, 'src', 'index.js'),
    `// ${safeName} — entry point\n'use strict';\n\nconsole.log('Hello from ${safeName}!');\n`
  );

  printStep('Creating README.md …');
  fs.writeFileSync(
    path.join(targetDir, 'README.md'),
    `# ${safeName}\n\nScaffolded with StarForge.\n`
  );

  // ── 5. Success summary ─────────────────────────────────────────────────
  printSuccess(`Project "${safeName}" created successfully!`);
  console.log(`  cd ${safeName}`);
  console.log('  starforge build\n');
}

module.exports = { initCommand };
