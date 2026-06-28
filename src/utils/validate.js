/**
 * validate.js — re-exports everything from validate-helpers.js.
 * Kept for backward-compat so existing `require('./validate')` calls work.
 */
'use strict';
module.exports = require('./validate-helpers');
