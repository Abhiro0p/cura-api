'use strict';

const router = require('express').Router();
const ProfileManager = require('../lib/profileManager');

const profiles = new ProfileManager();

// GET /api/profiles — list all profiles
router.get('/', (req, res) => {
    const names = profiles.list();
    const list = names.map((name) => {
        try {
            return { name, ...profiles.get(name) };
        } catch {
            return { name };
        }
    });
    res.json({ profiles: list, count: list.length });
});

// GET /api/profiles/:name — get a single profile
router.get('/:name', (req, res) => {
    try {
        const profile = profiles.get(req.params.name);
        res.json(profile);
    } catch (err) {
        res.status(404).json({ error: true, message: err.message });
    }
});

// POST /api/profiles — create or update a profile
router.post('/', (req, res) => {
    const { name, ...rest } = req.body;
    if (!name || typeof name !== 'string') {
        return res.status(400).json({ error: true, message: '`name` field is required' });
    }
    const saved = profiles.save(name, rest);
    res.status(201).json({ message: 'Profile saved', profile: saved });
});

// PUT /api/profiles/:name — update a profile by URL param
router.put('/:name', (req, res) => {
    const saved = profiles.save(req.params.name, req.body);
    res.json({ message: 'Profile updated', profile: saved });
});

// DELETE /api/profiles/:name — delete a profile
router.delete('/:name', (req, res) => {
    try {
        profiles.delete(req.params.name);
        res.json({ message: `Profile "${req.params.name}" deleted` });
    } catch (err) {
        res.status(404).json({ error: true, message: err.message });
    }
});

module.exports = router;
