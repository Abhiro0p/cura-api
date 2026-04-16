const CuraClient = require('../sdk');
const path = require('path');

async function example() {
    const client = new CuraClient('http://localhost:3000');

    try {
        console.log('--- Health Check ---');
        const health = await client.health();
        console.log(`Engine Status: ${health.engine.status}`);

        console.log('\n--- Available Profiles ---');
        const profiles = await client.getProfiles();
        console.log(profiles.map(p => p.name));

        // Note: To run this, you need a sample.stl file in this directory
        /*
        const modelPath = path.resolve(__dirname, 'test.stl');
        console.log(`\n--- Slicing ${modelPath} ---`);
        const jobId = await client.slice(modelPath, {
          profile: 'generic_fdm',
          layer_height: 0.15,
          infill_sparse_density: 15
        });
    
        console.log(`Job ID: ${jobId}`);
    
        client.on('progress', ({ progress }) => {
          console.log(`Progress: ${progress.toFixed(1)}%`);
        });
    
        const result = await client.waitForJob(jobId);
        console.log('Slicing Complete!');
    
        const gcodePath = path.resolve(__dirname, 'output.gcode');
        await client.downloadGcode(jobId, gcodePath);
        console.log(`Gcode saved to: ${gcodePath}`);
        */

    } catch (err) {
        console.error('Error:', err.message);
    }
}

example();
