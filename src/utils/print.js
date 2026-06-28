/**
 * print.js
 *
 * Output helpers that work with OR without chalk installed.
 * Commands require this instead of errors.js so they stay
 * runnable in a zero-npm-install test environment.
 */

'use strict';

let chalk;
try { chalk = require('chalk'); } catch { chalk = null; }

const c = {
  green:  (s) => chalk ? chalk.green(s)       : s,
  blue:   (s) => chalk ? chalk.blue(s)        : s,
  yellow: (s) => chalk ? chalk.yellow(s)      : s,
  cyan:   (s) => chalk ? chalk.cyan(s)        : s,
  bold:   (s) => chalk ? chalk.bold(s)        : s,
  yBold:  (s) => chalk ? chalk.yellow.bold(s) : s,
  gBold:  (s) => chalk ? chalk.green.bold(s)  : s,
};

function printStep(message) {
  console.log(`${c.blue('›')}  ${message}`);
}

function printSuccess(message) {
  console.log(`\n${c.green('✔')}  ${c.gBold(message)}\n`);
}

function printWarning(message, hints = []) {
  const lines = [''];
  lines.push(`${c.yellow('⚠')}  ${c.yBold(message)}`);
  for (const hint of hints) {
    lines.push(`     ${c.cyan('→')} ${hint}`);
  }
  lines.push('');
  process.stderr.write(lines.join('\n'));
}

module.exports = { printStep, printSuccess, printWarning };
