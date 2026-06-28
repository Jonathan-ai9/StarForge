/**
 * validate-helpers.js
 *
 * All pre-flight validation logic — pure Node built-ins only (fs, path).
 * Zero third-party dependencies. Safe to require in tests without npm install.
 */

'use strict';

const fs   = require('fs');
const path = require('path');
const { StarForgeError } = require('./star-forge-error');

const CONFIG_FILENAME = 'starforge.json';

// ─── Filesystem checks ────────────────────────────────────────────────────────

function assertDirExists(dirPath, label = 'Directory') {
  if (!fs.existsSync(dirPath)) {
    throw new StarForgeError('ERR_DIR_NOT_FOUND', `${label} does not exist: ${dirPath}`, {
      detail: `Looked for: ${path.resolve(dirPath)}`,
    });
  }
  if (!fs.statSync(dirPath).isDirectory()) {
    throw new StarForgeError('ERR_DIR_NOT_FOUND', `${label} is not a directory: ${dirPath}`, {
      detail: `Path exists but is a file: ${path.resolve(dirPath)}`,
      hints: [
        'Remove or rename the file at that path',
        'Choose a different target directory',
      ],
    });
  }
}

function assertDirEmpty(dirPath, force = false) {
  if (force || !fs.existsSync(dirPath)) return;
  const entries = fs.readdirSync(dirPath);
  if (entries.length > 0) {
    throw new StarForgeError('ERR_DIR_NOT_EMPTY', `Target directory is not empty: ${dirPath}`, {
      detail: `Found ${entries.length} item(s): ${entries.slice(0, 5).join(', ')}${entries.length > 5 ? ', …' : ''}`,
      extraHints: [`Use --force to overwrite: starforge init ${dirPath} --force`],
    });
  }
}

function assertFileExists(filePath, label = 'File') {
  if (!fs.existsSync(filePath)) {
    throw new StarForgeError('ERR_FILE_NOT_FOUND', `${label} not found: ${filePath}`, {
      detail: `Looked for: ${path.resolve(filePath)}`,
    });
  }
  try {
    fs.accessSync(filePath, fs.constants.R_OK);
  } catch {
    throw new StarForgeError('ERR_PERMISSION_DENIED', `Cannot read ${label}: ${filePath}`, {
      detail: `Path exists but is not readable: ${path.resolve(filePath)}`,
    });
  }
}

function assertWritable(targetPath) {
  const dir = fs.existsSync(targetPath) ? targetPath : path.dirname(targetPath);
  try {
    fs.accessSync(dir, fs.constants.W_OK);
  } catch {
    throw new StarForgeError('ERR_PERMISSION_DENIED', `No write permission: ${targetPath}`, {
      detail: `Checked write access on: ${path.resolve(dir)}`,
    });
  }
}

// ─── Configuration checks ─────────────────────────────────────────────────────

function assertConfigExists(cwd = process.cwd()) {
  const configPath = path.join(cwd, CONFIG_FILENAME);
  if (!fs.existsSync(configPath)) {
    throw new StarForgeError('ERR_NO_CONFIG', `No ${CONFIG_FILENAME} found in: ${cwd}`, {
      detail: `Looked for: ${configPath}`,
    });
  }
  return configPath;
}

function loadConfig(cwd = process.cwd()) {
  const configPath = assertConfigExists(cwd);
  let config;
  try {
    config = JSON.parse(fs.readFileSync(configPath, 'utf8'));
  } catch (cause) {
    throw new StarForgeError('ERR_CONFIG_PARSE', `Could not parse ${CONFIG_FILENAME}`, {
      detail: `Parse error: ${cause.message}`,
      cause,
    });
  }
  return { configPath, config };
}

function validateConfig(config, configPath) {
  const errors = [];

  if (!config.name || typeof config.name !== 'string') {
    errors.push('  • "name" is required and must be a string');
  } else if (!/^[a-z0-9-_]+$/i.test(config.name)) {
    errors.push('  • "name" must contain only letters, numbers, hyphens, and underscores');
  }

  if (!config.version || typeof config.version !== 'string') {
    errors.push('  • "version" is required and must be a string (e.g. "1.0.0")');
  }

  if (config.template !== undefined && typeof config.template !== 'string') {
    errors.push('  • "template" must be a string when provided');
  }

  if (config.outputDir !== undefined && typeof config.outputDir !== 'string') {
    errors.push('  • "outputDir" must be a string path when provided');
  }

  if (errors.length > 0) {
    throw new StarForgeError(
      'ERR_INVALID_CONFIG',
      `${CONFIG_FILENAME} has ${errors.length} validation error(s)`,
      {
        detail: `In ${configPath}:\n${errors.join('\n')}`,
        extraHints: [`Fix the fields listed above in: ${configPath}`],
      }
    );
  }
}

// ─── Argument checks ──────────────────────────────────────────────────────────

function assertRequiredArg(value, name, cmd) {
  if (!value || typeof value !== 'string' || value.trim() === '') {
    throw new StarForgeError('ERR_MISSING_ARGUMENT', `Missing required argument: <${name}>`, {
      detail: `The <${name}> argument is required for this command`,
      hints: [
        `Run \`starforge ${cmd} --help\` to see usage`,
        `Example: starforge ${cmd} <${name}>`,
      ],
    });
  }
}

function assertOneOf(value, allowed, name, cmd) {
  if (!allowed.includes(value)) {
    throw new StarForgeError('ERR_INVALID_ARGUMENT', `Invalid value for <${name}>: "${value}"`, {
      detail: `Allowed values: ${allowed.join(', ')}`,
      hints: [`Run \`starforge ${cmd} --help\` to see all options`],
    });
  }
}

module.exports = {
  assertDirExists,
  assertDirEmpty,
  assertFileExists,
  assertWritable,
  assertConfigExists,
  loadConfig,
  validateConfig,
  assertRequiredArg,
  assertOneOf,
  CONFIG_FILENAME,
};
