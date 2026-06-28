/**
 * validate.js — `starforge validate`
 *
 * Validates the project's starforge.json without building anything.
 * Useful as a pre-commit check or CI gate.
 */

'use strict';

const { printSuccess, printStep } = require('../utils/print');
const { loadConfig, validateConfig } = require('../utils/validate-helpers');

/**
 * @param {object} opts
 */
async function validateCommand(opts = {}) {
  printStep('Loading starforge.json …');
  const { configPath, config } = loadConfig();

  printStep('Validating configuration …');
  validateConfig(config, configPath);

  printSuccess(`starforge.json is valid`);
  console.log(`  Name     : ${config.name}`);
  console.log(`  Version  : ${config.version}`);
  console.log(`  Template : ${config.template || 'default'}`);
  console.log(`  Output   : ${config.outputDir || 'dist'}\n`);
}

module.exports = { validateCommand };
