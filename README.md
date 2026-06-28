# StarForge

A project scaffolding and build CLI tool.

## Installation

```bash
npm install -g starforge
```

## Commands

| Command | Description |
|---|---|
| `starforge init <name>` | Scaffold a new project |
| `starforge build` | Build the project in the current directory |
| `starforge validate` | Validate `starforge.json` without building |
| `starforge list-templates` | List available project templates |

### Global options

| Flag | Description |
|---|---|
| `--verbose` | Print extra diagnostic output and stack traces on errors |
| `-v, --version` | Show version number |
| `--help` | Show help for any command |

---

## Error messages (issue #210)

All errors follow a consistent format:

```
✖  <clear description of what went wrong>
   [ERR_CODE]
   <contextual detail — e.g. the path that was checked>

   What to do next:
     → step one
     → step two
```

### Error code reference

| Code | Meaning |
|---|---|
| `ERR_NO_CONFIG` | `starforge.json` not found in the current directory |
| `ERR_INVALID_CONFIG` | `starforge.json` contains invalid or missing fields |
| `ERR_CONFIG_PARSE` | `starforge.json` has a JSON syntax error |
| `ERR_DIR_NOT_EMPTY` | Target directory already contains files |
| `ERR_DIR_NOT_FOUND` | A required directory does not exist |
| `ERR_FILE_NOT_FOUND` | A required file does not exist |
| `ERR_PERMISSION_DENIED` | No read/write access to the path |
| `ERR_NETWORK` | A network request failed |
| `ERR_TEMPLATE_NOT_FOUND` | The requested template does not exist |
| `ERR_BUILD_FAILED` | The build step failed unexpectedly |
| `ERR_DEP_MISSING` | A required dependency is not installed |
| `ERR_INVALID_ARGUMENT` | An argument or option has an invalid value |
| `ERR_MISSING_ARGUMENT` | A required argument was not provided |
| `ERR_UNKNOWN` | Catch-all for unexpected errors |

### Example outputs

**Missing config:**
```
✖  No starforge.json configuration file found
   [ERR_NO_CONFIG]
   Looked for: /home/user/myproject/starforge.json

   What to do next:
     → Run `starforge init` to create a new project configuration
     → If you already have a config, make sure you are inside the project directory
```

**Non-empty directory:**
```
✖  Target directory is not empty: my-app
   [ERR_DIR_NOT_EMPTY]
   Found 3 item(s): index.js, package.json, src

   What to do next:
     → Choose a different directory: `starforge init <new-name>`
     → Delete the existing directory first, then retry
     → Use --force to overwrite (existing files will be lost)
     → Use --force to overwrite: starforge init my-app --force
```

**Bad JSON:**
```
✖  starforge.json could not be parsed
   [ERR_CONFIG_PARSE]
   Parse error: Unexpected token b in JSON at position 2

   What to do next:
     → Check the file for JSON syntax errors (trailing commas, missing quotes)
     → Use a JSON validator such as https://jsonlint.com to find the problem
```

---

## Development

```bash
npm test        # run tests (watch mode)
npm run test:run  # run tests once (CI)
```

## Project structure

```
starforge/
├── bin/
│   └── starforge.js        # CLI entry point
├── src/
│   ├── index.js             # Commander setup + global error boundary
│   ├── commands/
│   │   ├── init.js          # `starforge init`
│   │   ├── build.js         # `starforge build`
│   │   ├── validate.js      # `starforge validate`
│   │   └── list-templates.js
│   └── utils/
│       ├── errors.js        # Error formatting, StarForgeError class
│       └── validate.js      # Pre-flight validation helpers
└── tests/
    ├── errors.test.js
    ├── validate.test.js
    └── commands.test.js
```
