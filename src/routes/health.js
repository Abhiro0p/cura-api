'use strict';

const router = require('express').Router();
const os = require('os');
const CuraEngine = require('../lib/curaEngine');

const engine = new CuraEngine();

/**
 * GET /health
 * Status and system health reporter.
 * Includes CuraEngine availability and version information.
 */
router.get('/', async (req, res) => {
    let engineVersion = null;
    let engineStatus = 'unavailable';

    try {
        engineVersion = await engine.version();
        engineStatus = 'available';
    } catch {
        // Engine not found — report gracefully
    }

    res.json({
        status: 'ok',
        timestamp: new Date().toISOString(),
        uptime: process.uptime(),
        system: {
            platform: os.platform(),
            arch: os.arch(),
            loadAvg: os.loadavg(),
            freeMemMB: (os.freemem() / 1024 / 1024).toFixed(1),
        },
        engine: {
            status: engineStatus,
            version: engineVersion,
            path: process.env.CURA_ENGINE_PATH || 'CuraEngine',
        },
    });
});

module.exports = router;
