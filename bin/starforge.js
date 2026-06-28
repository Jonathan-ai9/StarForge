#!/usr/bin/env node
/**
 * bin/starforge.js — CLI entry point
 *
 * Boots the program and handles process-level errors that escape the
 * command handlers (e.g. synchronous throws during commander parse).
 */

'use strict';

const { program } = require('../src/index');
const { exitWithError, StarForgeError } = require('../src/utils/errors');

// Catch synchronous exceptions during argument parsing
try {
  program.parse(process.argv);
} catch (err) {
  // Commander throws its own error type for bad option syntax
  if (err.code === 'commander.unknownOption' || err.code === 'commander.missingArgument') {
    exitWithError(
      new StarForgeError('ERR_INVALID_ARGUMENT', err.message, {
        hints: ['Run `starforge --help` to see usage and available options'],
      })
    );
  }

  exitWithError(err, { verbose: process.argv.includes('--verbose') });
}

// Show help when no command is given
if (process.argv.length <= 2) {
  program.help();
}
