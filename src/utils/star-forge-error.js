/**
 * star-forge-error.js
 *
 * StarForgeError class — pure logic, zero third-party dependencies.
 * Safe to require in tests without npm install.
 */

'use strict';

const { ERROR_CATALOG } = require('./error-catalog');

class StarForgeError extends Error {
  /**
   * @param {string} code
   * @param {string} [message]
   * @param {object} [options]
   * @param {string}   [options.detail]
   * @param {string[]} [options.hints]      - Replaces catalog hints entirely
   * @param {string[]} [options.extraHints] - Appended to catalog hints
   * @param {number}   [options.exitCode]
   * @param {Error}    [options.cause]
   */
  constructor(code, message, options = {}) {
    const catalog = ERROR_CATALOG[code] || ERROR_CATALOG.ERR_UNKNOWN;
    super(message || catalog.title);
    this.name = 'StarForgeError';
    this.code = code || 'ERR_UNKNOWN';
    this.detail = options.detail || null;
    this.hints = options.hints || [
      ...catalog.hints,
      ...(options.extraHints || []),
    ];
    this.exitCode = options.exitCode !== undefined ? options.exitCode : catalog.exitCode;
    this.cause = options.cause || null;
  }
}

module.exports = { StarForgeError };
