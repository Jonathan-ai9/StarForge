/**
 * list-templates.js — `starforge list-templates`
 *
 * Lists all available project templates with descriptions.
 */

'use strict';

const chalk = require('chalk');
const { printStep } = require('../utils/errors');

const TEMPLATES = [
  {
    name: 'default',
    description: 'General-purpose project with a single entry point',
    usage: 'starforge init my-project',
  },
  {
    name: 'library',
    description: 'Reusable library with an index.js public API',
    usage: 'starforge init my-lib --template library',
  },
  {
    name: 'cli',
    description: 'Command-line tool with a bin/ entry and commander setup',
    usage: 'starforge init my-cli --template cli',
  },
];

async function listTemplatesCommand() {
  console.log('');
  console.log(chalk.bold('Available templates:'));
  console.log('');

  for (const tpl of TEMPLATES) {
    console.log(`  ${chalk.cyan.bold(tpl.name.padEnd(12))} ${tpl.description}`);
    console.log(`  ${' '.repeat(12)} ${chalk.dim('Example: ' + tpl.usage)}`);
    console.log('');
  }
}

module.exports = { listTemplatesCommand };
