'use strict';

const { spawn } = require('child_process');
const path = require('path');
const fs = require('fs');
const { EventEmitter } = require('events');

/**
 * Wraps the CuraEngine CLI process for programmatic slicing.
 */
class CuraEngine extends EventEmitter {
    /**
     * @param {object} options
     * @param {string} [options.enginePath]       - Path to CuraEngine binary
     * @param {string} [options.definitionsPath]  - Path to printer definition files directory
     */
    constructor(options = {}) {
        super();
        this.enginePath = options.enginePath
            || process.env.CURA_ENGINE_PATH
            || 'CuraEngine';
        this.definitionsPath = options.definitionsPath
            || process.env.CURA_DEFINITIONS_PATH
            || null;
    }

    /**
     * Verify the engine binary is reachable.
     * @returns {Promise<string>} - Engine version string
     */
    async version() {
        return new Promise((resolve, reject) => {
            const proc = spawn(this.enginePath, ['--version'], { timeout: 5000 });
            let out = '';
            proc.stdout.on('data', (d) => (out += d.toString()));
            proc.stderr.on('data', (d) => (out += d.toString()));
            proc.on('error', (err) =>
                reject(new Error(`CuraEngine not found at "${this.enginePath}": ${err.message}`))
            );
            proc.on('close', (code) => {
                if (out.trim()) return resolve(out.trim());
                resolve(`CuraEngine (exit ${code})`);
            });
        });
    }

    /**
     * Build the CuraEngine CLI argument list from a SliceJob.
     * @param {import('./models').SliceJob} job
     * @returns {string[]}
     */
    buildArgs(job) {
        const args = ['slice'];

        // Definition / profile files
        if (job.definitionFiles && job.definitionFiles.length) {
            for (const def of job.definitionFiles) {
                // Resolve absolute path if it exists in definitionsPath
                const abs = path.isAbsolute(def) ? def : (this.definitionsPath ? path.join(this.definitionsPath, def) : def);
                args.push('-j', abs);
            }
        } else if (this.definitionsPath) {
            const fallback = path.join(this.definitionsPath, 'fdmprinter.def.json');
            if (fs.existsSync(fallback)) args.push('-j', fallback);
        }

        // Global settings overrides
        if (job.settings) {
            for (const [key, value] of Object.entries(job.settings)) {
                args.push('-s', `${key}=${value}`);
            }
        }

        // Extruder-specific settings
        if (job.extruders && job.extruders.length) {
            for (let i = 0; i < job.extruders.length; i++) {
                const ext = job.extruders[i];
                args.push(`-e${i}`);

                // Extruder definition files (CuraEngine 5.x)
                if (ext.definitionFiles && ext.definitionFiles.length) {
                    for (const def of ext.definitionFiles) {
                        const abs = path.isAbsolute(def) ? def : (this.definitionsPath ? path.join(this.definitionsPath, def) : def);
                        args.push('-j', abs);
                    }
                }

                if (ext.settings) {
                    for (const [key, value] of Object.entries(ext.settings)) {
                        args.push('-s', `${key}=${value}`);
                    }
                }
            }
        }

        // Model file(s)
        const models = Array.isArray(job.modelPaths) ? job.modelPaths : [job.modelPaths];
        for (const m of models) {
            args.push('-l', m);
        }

        // Output file
        args.push('-o', job.outputPath);

        // Progress information
        args.push('-p');

        // Verbosity
        if (job.verbose) args.push('-v');

        return args;
    }

    /**
     * Run a slice job.
     * @param {import('./models').SliceJob} job
     * @returns {Promise<SliceResult>}
     */
    slice(job) {
        return new Promise((resolve, reject) => {
            const args = this.buildArgs(job);
            const env = { ...process.env };
            if (this.definitionsPath) {
                env.CURA_ENGINE_SEARCH_PATH = this.definitionsPath;
            }

            this.emit('start', { args });
            console.log(`[DEBUG] Executing: ${this.enginePath} ${args.join(' ')}`);

            const proc = spawn(this.enginePath, args, {
                env,
                stdio: ['ignore', 'pipe', 'pipe'],
            });

            const stdout = [];
            const stderr = [];
            let layerCount = 0;
            let currentLayer = 0;

            proc.stdout.on('data', (data) => {
                const text = data.toString();
                stdout.push(text);
                this.emit('stdout', text);

                // Parse progress from CuraEngine output
                const layerMatch = text.match(/Layer count:\s*(\d+)/i);
                if (layerMatch) layerCount = parseInt(layerMatch[1], 10);

                const progressMatch = text.match(/Progress:\s*([\d.]+)/i);
                if (progressMatch) {
                    const pct = parseFloat(progressMatch[1]) * 100;
                    this.emit('progress', { percent: pct, layer: currentLayer, totalLayers: layerCount });
                }

                const layerMatch2 = text.match(/\bLayer\s+(\d+)\b/i);
                if (layerMatch2) {
                    currentLayer = parseInt(layerMatch2[1], 10);
                    if (layerCount > 0) {
                        const pct = (currentLayer / layerCount) * 100;
                        this.emit('progress', { percent: pct, layer: currentLayer, totalLayers: layerCount });
                    }
                }
            });

            proc.stderr.on('data', (data) => {
                const text = data.toString();
                stderr.push(text);
                this.emit('stderr', text);

                // CuraEngine logs progress to stderr too
                const progressMatch = text.match(/Progress:\s*([\d.]+)/i);
                if (progressMatch) {
                    const pct = parseFloat(progressMatch[1]) * 100;
                    this.emit('progress', { percent: pct, layer: currentLayer, totalLayers: layerCount });
                }
            });

            proc.on('error', (err) => {
                reject(new Error(`Failed to spawn CuraEngine: ${err.message}`));
            });

            proc.on('close', (code) => {
                const result = {
                    exitCode: code,
                    stdout: stdout.join(''),
                    stderr: stderr.join(''),
                    outputPath: job.outputPath,
                    success: code === 0,
                };

                if (code !== 0) {
                    const err = new Error(
                        `CuraEngine exited with code ${code}. stderr: ${stderr.join('').slice(0, 500)}`
                    );
                    err.result = result;
                    this.emit('error', err);
                    return reject(err);
                }

                this.emit('done', result);
                resolve(result);
            });
        });
    }
}

module.exports = CuraEngine;
