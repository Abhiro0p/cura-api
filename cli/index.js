#!/usr/bin/env node
'use strict';

const { program } = require('commander');
const path = require('path');
const cliProgress = require('cli-progress');
const CuraClient = require('../sdk');

program
    .name('cura-slice')
    .description('CLI tool to slice 3D models via the CuraEngine API')
    .version('1.0.0')
    .requiredOption('-l, --model <path>', 'Path to input model (STL, OBJ, etc.)')
    .option('-p, --profile <name>', 'Printer profile name', 'generic_fdm')
    .option('-o, --output <path>', 'Output gcode path (defaults to [model].gcode)')
    .option('-u, --url <url>', 'API server URL', 'http://localhost:3000')
    .option('-s, --setting <key=value>', 'Override an engine setting', (val, memo) => {
        const [k, v] = val.split('=');
        memo[k] = isNaN(v) ? v : parseFloat(v);
        return memo;
    }, {})
    .option('--no-wait', 'Don\'t wait for job completion');

program.parse();

const options = program.opts();
const client = new CuraClient(options.url);

async function run() {
    try {
        const modelPath = path.resolve(options.model);
        const outputPath = options.output || path.join(path.dirname(modelPath), `${path.basename(modelPath, path.extname(modelPath))}.gcode`);

        console.log(`🚀 Connecting to ${options.url}...`);
        try {
            await client.health();
        } catch (err) {
            console.error(`❌ Error: Could not connect to API server. Is it running?`);
            process.exit(1);
        }

        console.log(`📤 Uploading model: ${path.basename(modelPath)}...`);
        const settings = {
            profile: options.profile,
            ...options.setting,
        };

        const jobId = await client.slice(modelPath, settings);
        console.log(`✅ Job queued: ${jobId}`);

        if (options.wait === false) {
            process.exit(0);
        }

        const progressBar = new cliProgress.SingleBar({
            format: 'Slicing | {bar} | {percentage}% | {status}',
            barCompleteChar: '\u2588',
            barIncompleteChar: '\u2591',
        });

        progressBar.start(100, 0, { status: 'starting' });

        client.on('progress', ({ progress, status }) => {
            progressBar.update(progress, { status });
        });

        const finalJob = await client.waitForJob(jobId);
        progressBar.stop();

        console.log(`📥 Downloading gcode to: ${outputPath}...`);
        await client.downloadGcode(jobId, outputPath);
        console.log(`✨ Done! Gcode saved.`);

    } catch (err) {
        console.error(`\n❌ Error: ${err.message}`);
        if (err.response && err.response.data) {
            console.error(JSON.stringify(err.response.data, null, 2));
        }
        process.exit(1);
    }
}

run();
