/**
 * error-catalog.js
 *
 * Pure data — no third-party dependencies.
 * Defines every known error code with its default title, hints, and exit code.
 * Imported by errors.js (which adds chalk formatting) AND by the test suite
 * (which needs zero npm packages).
 */

'use strict';

const ERROR_CATALOG = {
  ERR_NO_CONFIG: {
    title: 'No starforge.json configuration file found',
    hints: [
      'Run `starforge init` to create a new project configuration',
      'If you already have a config, make sure you are inside the project directory',
    ],
    exitCode: 1,
  },
  ERR_INVALID_CONFIG: {
    title: 'starforge.json contains invalid values',
    hints: [
      'Open starforge.json and fix the reported field',
      'Run `starforge validate` to check the full configuration before retrying',
      'See the schema reference: https://github.com/Nanle-code/StarForge/docs/config.md',
    ],
    exitCode: 1,
  },
  ERR_CONFIG_PARSE: {
    title: 'starforge.json could not be parsed',
    hints: [
      'Check the file for JSON syntax errors (trailing commas, missing quotes)',
      'Use a JSON validator such as https://jsonlint.com to find the problem',
    ],
    exitCode: 1,
  },
  ERR_DIR_NOT_EMPTY: {
    title: 'Target directory is not empty',
    hints: [
      'Choose a different directory: `starforge init <new-name>`',
      'Delete the existing directory first, then retry',
      'Use --force to overwrite (existing files will be lost)',
    ],
    exitCode: 1,
  },
  ERR_DIR_NOT_FOUND: {
    title: 'Directory does not exist',
    hints: [
      'Double-check the path you supplied',
      'Create the directory first with `mkdir <path>`',
    ],
    exitCode: 1,
  },
  ERR_FILE_NOT_FOUND: {
    title: 'Required file not found',
    hints: [
      'Verify the file path is correct',
      'Ensure the file has not been moved or deleted',
    ],
    exitCode: 1,
  },
  ERR_PERMISSION_DENIED: {
    title: 'Permission denied',
    hints: [
      'Check that you have write access to the target directory',
      'On Unix systems try: chmod u+w <path>',
      'On Windows, run the terminal as Administrator if the path is system-protected',
    ],
    exitCode: 1,
  },
  ERR_NETWORK: {
    title: 'Network request failed',
    hints: [
      'Check your internet connection',
      'If you are behind a proxy, set the HTTPS_PROXY environment variable',
      'Retry the command once the connection is restored',
    ],
    exitCode: 1,
  },
  ERR_TEMPLATE_NOT_FOUND: {
    title: 'Template not found',
    hints: [
      'Run `starforge list-templates` to see available templates',
      'Check the template name for typos',
      'If using a custom template, make sure the path or URL is correct',
    ],
    exitCode: 1,
  },
  ERR_BUILD_FAILED: {
    title: 'Build failed',
    hints: [
      'Review the error output above for the failing step',
      'Run `starforge build --verbose` for more detailed logs',
      'Make sure all dependencies are installed: `starforge install`',
    ],
    exitCode: 2,
  },
  ERR_DEP_MISSING: {
    title: 'Required dependency is not installed',
    hints: [
      'Run `starforge install` to install missing dependencies',
      'Or install manually with your package manager (npm / yarn / pnpm)',
    ],
    exitCode: 1,
  },
  ERR_INVALID_ARGUMENT: {
    title: 'Invalid argument',
    hints: [
      'Run `starforge <command> --help` for usage details',
    ],
    exitCode: 1,
  },
  ERR_MISSING_ARGUMENT: {
    title: 'Missing required argument',
    hints: [
      'Run `starforge <command> --help` to see required arguments',
    ],
    exitCode: 1,
  },
  ERR_UNKNOWN: {
    title: 'An unexpected error occurred',
    hints: [
      'Run the command again with --verbose for more information',
      'Search existing issues: https://github.com/Nanle-code/StarForge/issues',
      'Open a new issue if the problem persists, and include the full error output',
    ],
    exitCode: 1,
  },
};

module.exports = { ERROR_CATALOG };
