'use strict';

const assert = require('assert');
const path = require('path');
const fs = require('fs');
const ProfileManager = require('../src/lib/profileManager');

async function testProfileManager() {
    console.log('🧪 Testing ProfileManager...');

    const testDir = path.join(__dirname, 'test_profiles');
    if (!fs.existsSync(testDir)) fs.mkdirSync(testDir);

    const manager = new ProfileManager(testDir);

    // 1. Create a profile
    const profile = {
        definitionFiles: ['base.json'],
        settings: { layer_height: 0.2 },
        extruders: [{ settings: { nozzle: 0.4 } }]
    };
    manager.save('test_p', profile);

    const saved = manager.get('test_p');
    assert.strictEqual(saved.name, 'test_p');
    assert.strictEqual(saved.settings.layer_height, 0.2);
    console.log('   ✅ Save/Get profile passed');

    // 2. Resolve with overrides
    const resolved = manager.resolve('test_p', {
        layer_height: 0.1,
        definitionFiles: ['over.json'],
        extruders: [{ settings: { nozzle: 0.6 } }]
    });

    assert.strictEqual(resolved.settings.layer_height, 0.1);
    assert.deepStrictEqual(resolved.definitionFiles, ['base.json', 'over.json']);
    assert.strictEqual(resolved.extruders[0].settings.nozzle, 0.6);
    console.log('   ✅ Resolution with overrides passed');

    // Cleanup
    fs.rmSync(testDir, { recursive: true, force: true });
    console.log('✨ ProfileManager unit tests PASSED');
}

testProfileManager().catch(err => {
    console.error('❌ ProfileManager unit tests FAILED:', err);
    process.exit(1);
});
