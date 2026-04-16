'use strict';

const CuraClient = require('../sdk');
const { spawn } = require('child_process');
const path = require('path');
const fs = require('fs');

async function verify() {
    console.log('🧪 Starting End-to-End Verification...');

    // 1. Start the server
    console.log('📡 Starting API server...');
    const logFile = fs.openSync('server.log', 'w');
    const server = spawn('npm', ['start'], {
        stdio: ['ignore', logFile, logFile],
        env: { ...process.env, NODE_ENV: 'test' }
    });

    // Wait for server to boot
    await new Promise(resolve => setTimeout(resolve, 5000));

    const client = new CuraClient('http://localhost:3000');

    try {
        // 2. Health Check
        console.log('\n🔍 [1/5] Testing Health Check...');
        const health = await client.health();
        console.log(`   Engine status: ${health.engine.status}`);
        console.log(`   Engine version: ${health.engine.version}`);
        if (health.engine.status !== 'available') throw new Error('Engine not available');

        // 3. Profile Management
        console.log('\n📂 [2/5] Testing Profiles...');
        const profiles = await client.getProfiles();
        console.log(`   Available profiles: ${profiles.map(p => p.name).join(', ')}`);
        if (!profiles.some(p => p.name === 'generic_fdm')) throw new Error('Default profile missing');

        // 4. Slicing via SDK
        console.log('\n⚙️ [3/5] Testing Slicing via SDK...');
        const modelPath = path.resolve(__dirname, '../examples/cube.stl');
        const jobId = await client.slice(modelPath, {
            profile: 'generic_fdm',
            layer_height: 0.2
        });
        console.log(`   Job submitted: ${jobId}`);

        client.on('progress', ({ progress, status }) => {
            process.stdout.write(`   Progress: ${progress.toFixed(1)}% (${status})\r`);
        });

        const result = await client.waitForJob(jobId);
        process.stdout.write('\n');
        console.log(`   Slicing complete: ${result.status}`);

        // 5. Download G-code
        console.log('\n💾 [4/5] Testing G-code Download...');
        const gcodePath = path.resolve(__dirname, '../test_output.gcode');
        await client.downloadGcode(jobId, gcodePath);
        const gcodeSize = fs.statSync(gcodePath).size;
        console.log(`   G-code saved: ${gcodePath} (${gcodeSize} bytes)`);
        if (gcodeSize < 100) throw new Error('Generated G-code is too small');

        // 6. CLI Tool Check
        console.log('\n🖥️  [5/5] Testing CLI Tool...');
        const cliPath = path.resolve(__dirname, '../cli/index.js');
        const cliOutput = path.resolve(__dirname, '../cli_test.gcode');

        await new Promise((resolve, reject) => {
            const cli = spawn('node', [cliPath, '-l', modelPath, '-o', cliOutput], { stdio: 'inherit' });
            cli.on('close', (code) => {
                if (code === 0) resolve();
                else reject(new Error(`CLI tool failed with code ${code}`));
            });
        });
        console.log(`   CLI slicing complete. Output: ${cliOutput}`);

        console.log('\n✅ VERIFICATION SUCCESSFUL! All functions are working.');

    } catch (err) {
        console.error(`\n❌ VERIFICATION FAILED: ${err.message}`);
        process.exit(1);
    } finally {
        console.log('\n🛑 Shutting down server...');
        server.kill();
        fs.closeSync(logFile);
    }
}

verify();
