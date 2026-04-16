'use strict';

/**
 * Data models for the CuraEngine API wrapper.
 */

/**
 * Represents a slicing job.
 * @typedef {object} SliceJob
 * @property {string|string[]} modelPaths       - Absolute path(s) to input model file(s)
 * @property {string}          outputPath       - Absolute path for the output gcode file
 * @property {string[]}        [definitionFiles]- Paths to .def.json printer definition files
 * @property {object}          [settings]       - Key/value map of global setting overrides
 * @property {ExtruderConfig[]}[extruders]      - Per-extruder configuration
 * @property {boolean}         [verbose]        - Enable verbose logging
 */

/**
 * @typedef {object} ExtruderConfig
 * @property {number} index     - Extruder index (0-based)
 * @property {object} settings  - Extruder-specific setting overrides
 */

/**
 * Result of a completed slice operation.
 * @typedef {object} SliceResult
 * @property {boolean} success    - Whether slicing succeeded
 * @property {number}  exitCode   - CuraEngine exit code
 * @property {string}  outputPath - Path to the generated gcode file
 * @property {string}  stdout     - Raw stdout from the engine
 * @property {string}  stderr     - Raw stderr from the engine
 */

/**
 * Job queue entry for tracking async slice operations.
 * @typedef {object} JobEntry
 * @property {string}   id          - Unique job ID
 * @property {string}   status      - 'pending' | 'running' | 'done' | 'error'
 * @property {number}   progress    - Completion percentage (0-100)
 * @property {number}   createdAt   - Unix timestamp (ms)
 * @property {number}   [startedAt] - When the job started
 * @property {number}   [doneAt]    - When the job completed/failed
 * @property {string}   [outputPath]- Path to gcode when done
 * @property {string}   [error]     - Error message if failed
 * @property {object}   [request]   - Original request params (sanitized)
 */

/**
 * Printer profile stored in the profiles directory.
 * @typedef {object} PrinterProfile
 * @property {string}   name              - Profile identifier
 * @property {string}   [description]     - Human-readable description
 * @property {string[]} [definitionFiles] - Paths to .def.json files for this printer
 * @property {object}   [settings]        - Default settings for this profile
 * @property {object[]} [extruders]       - Default extruder configs
 */

module.exports = {};
