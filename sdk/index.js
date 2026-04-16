'use strict';

const fs = require('fs');
const path = require('path');
const axios = require('axios');
const FormData = require('form-data');
const { EventEmitter } = require('events');

/**
 * Node.js SDK for the CuraEngine API.
 */
class CuraClient extends EventEmitter {
    /**
     * @param {string} [baseUrl] - URL of the CuraEngine API server
     */
    constructor(baseUrl = 'http://localhost:3000') {
        super();
        this.baseUrl = baseUrl.replace(/\/$/, '');
    }

    /**
     * Submit a new slice job.
     * @param {string|Buffer|ReadableStream} model - Model file path or data
     * @param {object} [settings] - Slicing settings and overrides
     * @returns {Promise<string>} jobId
     */
    async slice(model, settings = {}) {
        const form = new FormData();

        if (typeof model === 'string') {
            form.append('model', fs.createReadStream(model));
        } else {
            form.append('model', model, { filename: 'model.stl' });
        }

        form.append('settings', JSON.stringify(settings));

        const response = await axios.post(`${this.baseUrl}/api/slice`, form, {
            headers: form.getHeaders(),
        });

        return response.data.jobId;
    }

    /**
     * Get current status of a job.
     * @param {string} id
     */
    async getJob(id) {
        const response = await axios.get(`${this.baseUrl}/api/jobs/${id}`);
        return response.data;
    }

    /**
     * Poll a job until it completes or fails.
     * @param {string} id
     * @param {number} [interval] - Polling interval in ms (default 1000)
     * @returns {Promise<object>} Final job state
     */
    async waitForJob(id, interval = 1000) {
        return new Promise((resolve, reject) => {
            const poll = async () => {
                try {
                    const job = await this.getJob(id);
                    this.emit('progress', { id, progress: job.progress, status: job.status });

                    if (job.status === 'done') return resolve(job);
                    if (job.status === 'error') return reject(new Error(job.error));

                    setTimeout(poll, interval);
                } catch (err) {
                    reject(err);
                }
            };
            poll();
        });
    }

    /**
     * Download the generated gcode for a completed job.
     * @param {string} id
     * @param {string} [destPath] - Path to save the file
     * @returns {Promise<Buffer|void>} Buffer if destPath not provided, else void
     */
    async downloadGcode(id, destPath = null) {
        const response = await axios.get(`${this.baseUrl}/api/jobs/${id}/download`, {
            responseType: destPath ? 'stream' : 'arraybuffer',
        });

        if (destPath) {
            const writer = fs.createWriteStream(destPath);
            response.data.pipe(writer);
            return new Promise((resolve, reject) => {
                writer.on('finish', resolve);
                writer.on('error', reject);
            });
        }

        return response.data;
    }

    /**
     * List available printer profiles.
     */
    async getProfiles() {
        const response = await axios.get(`${this.baseUrl}/api/profiles`);
        return response.data.profiles;
    }

    /**
     * Check API health.
     */
    async health() {
        const response = await axios.get(`${this.baseUrl}/health`);
        return response.data;
    }
}

module.exports = CuraClient;
