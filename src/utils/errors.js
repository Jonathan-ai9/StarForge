/**
 * errors.js — CLI-facing error utilities (requires chalk).
 *
 * Re-exports StarForgeError and formatError, and adds chalk colouring
 * plus the print helpers used by commands.
 *
 * The pure logic lives in:
 *   star-forge-error.js  (class, zero deps)
 *   error-catalog.js     (catalog data, zero deps)
 *   format-error.js      (formatter, zero deps — accepts optional style fns)
 */

'use strict';

const chalk = require('chalk');
const { StarForgeError } = require('./star-forge-error');
const { ERROR_CATALOG }  = require('./error-catalog');
const { formatError: _formatError } = require('./format-error');

// Build a chalk-backed style object once
const chalkStyle = {
  bold:   (s) => chalk.bold(s),
  dim:    (s) => chalk.dim(s),
  red:    (s) => chalk.red(s),
  yellow: (s) => chalk.yellow(s),
  cyan:   (s) => chalk.cyan(s),
};

/**
 * Formats an error with ANSI colours for terminal output.
 */
function formatError(err, opts = {}) {
  return _formatError(err, { ...opts, style: chalkStyle });
}

/**
 * Prints a formatted error to stderr and exits the process.
 */
function exitWithError(err, opts = {}) {
  process.stderr.write(formatError(err, opts));
  process.exit(err.exitCode || 1);
}

/**
 * Non-fatal warning to stderr.
 */
function printWarning(message, hints = []) {
  const lines = [''];
  lines.push(`${chalk.yellow('⚠')}  ${chalk.yellow.bold(message)}`);
  for (const hint of hints) {
    lines.push(`   ${chalk.cyan('→')} ${hint}`);
  }
  lines.push('');
  process.stderr.write(lines.join('\n'));
}

function printSuccess(message) {
  console.log(`\n${chalk.green('✔')}  ${chalk.green.bold(message)}\n`);
}

function printStep(message) {
  console.log(`${chalk.blue('›')}  ${message}`);
}

module.exports = {
  StarForgeError,
  ERROR_CATALOG,
  formatError,
  exitWithError,
  printWarning,
  printSuccess,
  printStep,
};
