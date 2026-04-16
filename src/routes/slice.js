'use strict';

const router = require('express').Router();
const path = require('path');
const fs = require('fs');
const os = require('os');

const { upload } = require('../middleware/upload');
const CuraEngine = require('../lib/curaEngine');
const ProfileManager = require('../lib/profileManager');
const jobQueue = require('../lib/jobQueue');

const profiles = new ProfileManager();
const engine = new CuraEngine();

const OUTPUT_DIR = process.env.OUTPUT_DIR
    ? path.resolve(process.env.OUTPUT_DIR)
    : path.join(os.tmpdir(), 'cura-output');

if (!fs.existsSync(OUTPUT_DIR)) {
    fs.mkdirSync(OUTPUT_DIR, { recursive: true });
}

// ─────────────────────────────────────────────────────────────────────────────
// POST /api/slice
// Accepts multipart/form-data:
//   model    (file)   — STL / OBJ / 3MF model file
//   settings (text)   — JSON string with slicing options
//
// settings shape:
// {
//   "profile": "generic_fdm",         // optional profile name
//   "layer_height": 0.2,              // any CuraEngine setting key=value
//   "infill_sparse_density": 20,
//   "definitionFiles": ["/path/to/printer.def.json"],
//   "extruders": [{ "settings": { "material_diameter": 1.75 } }]
// }
// ─────────────────────────────────────────────────────────────────────────────
router.post('/', upload.single('model'), (req, res) => {
    if (!req.file) {
        return res.status(400).json({ error: true, message: 'No model file uploaded. Use field name "model".' });
    }

    let userSettings = {};
    if (req.body.settings) {
        try {
            userSettings = typeof req.body.settings === 'string'
                ? JSON.parse(req.body.settings)
                : req.body.settings;
        } catch {
            return res.status(400).json({ error: true, message: 'Invalid JSON in `settings` field.' });
        }
    }

    const { profile: profileName, definitionFiles, extruders, ...settingOverrides } = userSettings;

    // Resolve profile + overrides
    let resolved;
    try {
        resolved = profiles.resolve(profileName || null, {
            ...(definitionFiles ? { definitionFiles } : {}),
            ...(extruders ? { extruders } : {}),
            ...settingOverrides,
        });
    } catch (err) {
        return res.status(404).json({ error: true, message: err.message });
    }

    const modelPath = req.file.path;
    const outputFileName = `${path.basename(modelPath, path.extname(modelPath))}.gcode`;
    const outputPath = path.join(OUTPUT_DIR, outputFileName);

    const jobRequest = {
        model: req.file.originalname,
        profile: profileName || null,
        settings: settingOverrides,
    };

    const jobId = jobQueue.enqueue(jobRequest, (id) => {
        const job = {
            modelPaths: modelPath,
            outputPath,
            definitionFiles: resolved.definitionFiles,
            settings: resolved.settings,
            extruders: resolved.extruders,
        };

        // Wire progress updates
        const onProgress = ({ percent, layer, totalLayers }) => {
            jobQueue.updateProgress(id, percent);
        };
        engine.on('progress', onProgress);

        return engine.slice(job).finally(() => {
            engine.removeListener('progress', onProgress);
            // Clean up uploaded file after slicing
            try { fs.unlinkSync(modelPath); } catch { }
        });
    });

    res.status(202).json({
        jobId,
        status: 'pending',
        message: 'Slice job queued',
        links: {
            status: `/api/jobs/${jobId}`,
            download: `/api/jobs/${jobId}/download`,
        },
    });
});

// ─────────────────────────────────────────────────────────────────────────────
// GET /api/jobs — list all jobs (when mounted at /api/jobs)
// ─────────────────────────────────────────────────────────────────────────────
router.get('/', (req, res) => {
    const jobs = jobQueue.getAll().map(sanitizeJob);
    res.json({ jobs, count: jobs.length });
});

// ─────────────────────────────────────────────────────────────────────────────
// GET /:id — get job status
// ─────────────────────────────────────────────────────────────────────────────
router.get('/:id', (req, res) => {
    const job = jobQueue.get(req.params.id);
    if (!job) return res.status(404).json({ error: true, message: 'Job not found' });
    res.json(sanitizeJob(job));
});

// ─────────────────────────────────────────────────────────────────────────────
// GET /:id/download — stream the gcode file
// ─────────────────────────────────────────────────────────────────────────────
router.get('/:id/download', (req, res) => {
    const job = jobQueue.get(req.params.id);
    if (!job) return res.status(404).json({ error: true, message: 'Job not found' });
    if (job.status !== 'done') {
        return res.status(409).json({ error: true, message: `Job is not done yet (status: ${job.status})` });
    }
    if (!job.outputPath || !fs.existsSync(job.outputPath)) {
        return res.status(404).json({ error: true, message: 'Output file not found' });
    }

    const filename = path.basename(job.outputPath);
    res.setHeader('Content-Type', 'text/x-gcode');
    res.setHeader('Content-Disposition', `attachment; filename="${filename}"`);
    fs.createReadStream(job.outputPath).pipe(res);
});

// ─────────────────────────────────────────────────────────────────────────────
// DELETE /:id — cancel pending job or remove record
// ─────────────────────────────────────────────────────────────────────────────
router.delete('/:id', (req, res) => {
    const job = jobQueue.get(req.params.id);
    if (!job) return res.status(404).json({ error: true, message: 'Job not found' });
    // Clean up output file if present
    if (job.outputPath && fs.existsSync(job.outputPath)) {
        try { fs.unlinkSync(job.outputPath); } catch { }
    }
    res.json({ message: `Job ${req.params.id} removed` });
});

function sanitizeJob(job) {
    return {
        id: job.id,
        status: job.status,
        progress: job.progress,
        createdAt: new Date(job.createdAt).toISOString(),
        startedAt: job.startedAt ? new Date(job.startedAt).toISOString() : null,
        doneAt: job.doneAt ? new Date(job.doneAt).toISOString() : null,
        request: job.request,
        error: job.error || null,
        links: job.status === 'done'
            ? { download: `/api/jobs/${job.id}/download` }
            : null,
    };
}

module.exports = router;
