/**
 * format-error.js
 *
 * Builds the formatted error string.
 * Depends only on StarForgeError and ERROR_CATALOG — no chalk.
 * Chalk is applied in errors.js (the CLI-facing layer).
 *
 * Exported separately so tests can assert on plain-text output
 * without needing chalk installed.
 */

'use strict';

const { StarForgeError } = require('./star-forge-error');
const { ERROR_CATALOG } = require('./error-catalog');

const INDENT = '   ';

/**
 * Returns the formatted error as a plain string (no ANSI codes).
 * The CLI layer wraps individual segments in chalk before printing.
 *
 * @param {StarForgeError|Error} err
 * @param {object} [opts]
 * @param {boolean} [opts.verbose]
 * @param {{ bold?: fn, dim?: fn, red?: fn, yellow?: fn, cyan?: fn }} [opts.style]
 *   Optional colouring callbacks. If omitted, plain text is returned.
 * @returns {string}
 */
function formatError(err, opts = {}) {
  const style = opts.style || {};
  const bold   = style.bold   || ((s) => s);
  const dim    = style.dim    || ((s) => s);
  const red    = style.red    || ((s) => s);
  const yellow = style.yellow || ((s) => s);
  const cyan   = style.cyan   || ((s) => s);

  const lines = [];
  const isKnown = err instanceof StarForgeError;

  // ── Header ──────────────────────────────────────────────────────────────
  const title = isKnown ? err.message : 'An unexpected error occurred';
  lines.push('');
  lines.push(`${red('✖')}  ${bold(red(title))}`);

  // ── Error code badge ────────────────────────────────────────────────────
  if (isKnown && err.code && err.code !== 'ERR_UNKNOWN') {
    lines.push(`${INDENT}${dim(`[${err.code}]`)}`);
  }

  // ── Contextual detail ────────────────────────────────────────────────────
  if (isKnown && err.detail) {
    lines.push('');
    lines.push(`${INDENT}${dim(err.detail)}`);
  }

  // ── Underlying message for plain errors ──────────────────────────────────
  if (!isKnown && err.message) {
    lines.push(`${INDENT}${dim(err.message)}`);
  }

  // ── Hints / next steps ───────────────────────────────────────────────────
  const hints = isKnown ? err.hints : ERROR_CATALOG.ERR_UNKNOWN.hints;
  if (hints && hints.length > 0) {
    lines.push('');
    lines.push(`${INDENT}${yellow('What to do next:')}`);
    for (const hint of hints) {
      lines.push(`${INDENT}  ${cyan('→')} ${hint}`);
    }
  }

  // ── Stack trace (verbose only) ────────────────────────────────────────────
  if (opts.verbose) {
    const source = (isKnown && err.cause) ? err.cause : err;
    if (source && source.stack) {
      lines.push('');
      lines.push(`${INDENT}${dim('Stack trace:')}`);
      for (const line of source.stack.split('\n').slice(1)) {
        lines.push(`${INDENT}${dim(line)}`);
      }
    }
  }

  lines.push('');
  return lines.join('\n');
}

module.exports = { formatError };
