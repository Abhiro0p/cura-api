'use strict';

require('dotenv').config();
require('express-async-errors');

const express = require('express');
const cors = require('cors');
const morgan = require('morgan');
const path = require('path');

const healthRouter = require('./routes/health');
const profilesRouter = require('./routes/profiles');
const sliceRouter = require('./routes/slice');
const { errorHandler } = require('./middleware/validate');

const app = express();
const PORT = parseInt(process.env.PORT || '3000', 10);
const HOST = process.env.HOST || '0.0.0.0';

// ── Middleware ────────────────────────────────────────────────────────────────
app.use(cors());
app.use(morgan(process.env.NODE_ENV === 'production' ? 'combined' : 'dev'));
app.use(express.json({ limit: '1mb' }));
app.use(express.urlencoded({ extended: true }));

// ── Routes ───────────────────────────────────────────────────────────────────
app.get('/', (req, res) => {
    res.json({
        name: 'CuraEngine API',
        version: require('../package.json').version,
        docs: 'https://github.com/your-org/cura-engine-api#readme',
        endpoints: {
            health: 'GET  /health',
            slice: 'POST /api/slice',
            jobs: 'GET  /api/jobs',
            jobStatus: 'GET  /api/jobs/:id',
            download: 'GET  /api/jobs/:id/download',
            profiles: 'GET  /api/profiles',
        },
    });
});

app.use('/health', healthRouter);
app.use('/api/profiles', profilesRouter);
app.use('/api/slice', sliceRouter);
app.use('/api/jobs', sliceRouter);

// 404 handler
app.use((req, res) => {
    res.status(404).json({ error: true, status: 404, message: `Route not found: ${req.method} ${req.path}` });
});

// Central error handler
app.use(errorHandler);

// ── Start ─────────────────────────────────────────────────────────────────────
let server;

function start() {
    server = app.listen(PORT, HOST, () => {
        console.log(`🚀 CuraEngine API running at http://${HOST}:${PORT}`);
        console.log(`   Engine path: ${process.env.CURA_ENGINE_PATH || 'CuraEngine'}`);
        console.log(`   Definitions: ${process.env.CURA_DEFINITIONS_PATH || '(not set)'}`);
        console.log(`   Profiles dir: ${process.env.PROFILES_DIR || './profiles'}`);
        console.log(`   Max concurrent jobs: ${process.env.MAX_CONCURRENT_JOBS || 2}`);
    });
    return server;
}

function stop() {
    return new Promise((resolve, reject) => {
        if (!server) return resolve();
        server.close((err) => (err ? reject(err) : resolve()));
    });
}

// Graceful shutdown
process.on('SIGTERM', async () => {
    console.log('Received SIGTERM, shutting down...');
    await stop();
    process.exit(0);
});
process.on('SIGINT', async () => {
    console.log('\nReceived SIGINT, shutting down...');
    await stop();
    process.exit(0);
});

// Run if invoked directly
if (require.main === module) {
    start();
}

module.exports = { app, start, stop };
