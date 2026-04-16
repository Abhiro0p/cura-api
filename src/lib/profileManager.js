'use strict';

const fs = require('fs');
const path = require('path');

const PROFILES_DIR = process.env.PROFILES_DIR
    || path.resolve(__dirname, '../../profiles');

/**
 * Manages printer profiles stored as JSON files.
 */
class ProfileManager {
    constructor(profilesDir = PROFILES_DIR) {
        this.profilesDir = profilesDir;
        this._ensureDir();
    }

    _ensureDir() {
        if (!fs.existsSync(this.profilesDir)) {
            fs.mkdirSync(this.profilesDir, { recursive: true });
        }
    }

    _filePath(name) {
        // Sanitize to prevent path traversal
        const safe = path.basename(name).replace(/[^a-zA-Z0-9_\-.]/g, '_');
        return path.join(this.profilesDir, `${safe}.json`);
    }

    /**
     * List all available profile names.
     * @returns {string[]}
     */
    list() {
        return fs
            .readdirSync(this.profilesDir)
            .filter((f) => f.endsWith('.json'))
            .map((f) => path.basename(f, '.json'));
    }

    /**
     * Load a profile by name.
     * @param {string} name
     * @returns {import('./models').PrinterProfile}
     */
    get(name) {
        const fp = this._filePath(name);
        if (!fs.existsSync(fp)) {
            throw new Error(`Profile "${name}" not found`);
        }
        return JSON.parse(fs.readFileSync(fp, 'utf8'));
    }

    /**
     * Save or overwrite a profile.
     * @param {string} name
     * @param {import('./models').PrinterProfile} profile
     */
    save(name, profile) {
        const fp = this._filePath(name);
        const data = { name, ...profile };
        fs.writeFileSync(fp, JSON.stringify(data, null, 2), 'utf8');
        return data;
    }

    /**
     * Delete a profile.
     * @param {string} name
     */
    delete(name) {
        const fp = this._filePath(name);
        if (!fs.existsSync(fp)) throw new Error(`Profile "${name}" not found`);
        fs.unlinkSync(fp);
    }

    /**
     * Merge a base profile with per-job overrides to produce a final SliceJob config.
     * @param {string|null}  profileName  - Optional profile to load as base
     * @param {object}       [overrides]  - Job-level setting overrides
     * @returns {{ definitionFiles: string[], settings: object, extruders: object[] }}
     */
    resolve(profileName, overrides = {}) {
        let base = { definitionFiles: [], settings: {}, extruders: [] };

        if (profileName) {
            const profile = this.get(profileName);
            base.definitionFiles = profile.definitionFiles || [];
            base.settings = { ...(profile.settings || {}) };
            base.extruders = profile.extruders ? profile.extruders.map((e) => ({ ...e })) : [];
        }

        // Merge overrides
        const { definitionFiles, extruders, ...settingOverrides } = overrides;
        if (definitionFiles) base.definitionFiles = [...base.definitionFiles, ...definitionFiles];

        if (extruders) {
            base.extruders = extruders.map(ext => ({
                ...ext,
                definitionFiles: ext.definitionFiles || []
            }));
        }

        base.settings = { ...base.settings, ...settingOverrides };

        return base;
    }
}

module.exports = ProfileManager;
