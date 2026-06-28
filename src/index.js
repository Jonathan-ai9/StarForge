/**
 * index.js — StarForge CLI entry point
 *
 * Wires commander commands to their handlers and installs a global error
 * boundary so every unhandled error is formatted consistently before exit.
 */

'use strict';

const { Command } = require('commander');
const { exitWithError, StarForgeError } = require('./utils/errors');
const { initCommand } = require('./commands/init');
const { buildCommand } = require('./commands/build');
const { validateCommand } = require('./commands/validate');
const { listTemplatesCommand } = require('./commands/list-templates');

const program = new Command();

program
  .name('starforge')
  .description('StarForge — project scaffolding and build tool')
  .version('1.0.0', '-v, --version')
  // Global flag available to all sub-commands
  .option('--verbose', 'print extra diagnostic output');

// ── init ─────────────────────────────────────────────────────────────────────

program
  .command('init <project-name>')
  .description('Scaffold a new StarForge project')
  .option('--force', 'overwrite an existing non-empty directory')
  .option('--template <name>', 'project template to use (default: "default")')
  .action(async (name, opts) => {
    await run(() => initCommand(name, { ...program.opts(), ...opts }));
  });

// ── build ─────────────────────────────────────────────────────────────────────

program
  .command('build')
  .description('Build the project in the current directory')
  .option('--clean', 'remove the output directory before building')
  .action(async (opts) => {
    await run(() => buildCommand({ ...program.opts(), ...opts }));
  });

// ── validate ─────────────────────────────────────────────────────────────────

program
  .command('validate')
  .description('Validate starforge.json without building')
  .action(async (opts) => {
    await run(() => validateCommand({ ...program.opts(), ...opts }));
  });

// ── list-templates ────────────────────────────────────────────────────────────

program
  .command('list-templates')
  .description('List all available project templates')
  .action(async () => {
    await run(() => listTemplatesCommand());
  });

// ── Unknown command handler ────────────────────────────────────────────────────

program.on('command:*', (operands) => {
  exitWithError(
    new StarForgeError(
      'ERR_INVALID_ARGUMENT',
      `Unknown command: "${operands[0]}"`,
      {
        detail: `"${operands[0]}" is not a recognised StarForge command`,
        hints: [
          'Run `starforge --help` to see all available commands',
          `Did you mean one of: init, build, validate, list-templates?`,
        ],
      }
    )
  );
});

// ── Global error boundary ─────────────────────────────────────────────────────

/**
 * Wraps an async command handler so all errors — known and unknown — are
 * formatted consistently and the process exits with the right code.
 *
 * @param {() => Promise<void>} fn
 */
async function run(fn) {
  try {
    await fn();
  } catch (err) {
    const verbose = program.opts().verbose || false;
    exitWithError(err, { verbose });
  }
}

module.exports = { program };
