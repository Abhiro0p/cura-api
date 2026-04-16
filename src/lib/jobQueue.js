'use strict';

const { EventEmitter } = require('events');
const { v4: uuidv4 } = require('uuid');

const MAX_CONCURRENT = parseInt(process.env.MAX_CONCURRENT_JOBS || '2', 10);
const JOB_TTL = parseInt(process.env.JOB_TTL || '3600000', 10);

/**
 * Async job queue for managing concurrent CuraEngine slice operations.
 * Emits: 'enqueued', 'start', 'progress', 'done', 'error'
 */
class JobQueue extends EventEmitter {
    constructor(options = {}) {
        super();
        this._maxConcurrent = options.maxConcurrent || MAX_CONCURRENT;
        this._jobTTL = options.jobTTL || JOB_TTL;
        this._jobs = new Map();   // jobId -> JobEntry
        this._running = 0;
        this._queue = [];         // Array of pending { job, fn, resolve, reject }
        this._cleanupInterval = setInterval(() => this._cleanup(), 60_000);
        this._cleanupInterval.unref();
    }

    /**
     * Enqueue a slicing task.
     * @param {object}   request - Original request params (for display)
     * @param {function} fn      - Async function that performs the slice, receives (jobId)
     * @returns {string}          jobId
     */
    enqueue(request, fn) {
        const id = uuidv4();
        const entry = {
            id,
            status: 'pending',
            progress: 0,
            createdAt: Date.now(),
            startedAt: null,
            doneAt: null,
            outputPath: null,
            error: null,
            request,
        };
        this._jobs.set(id, entry);

        const p = new Promise((resolve, reject) => {
            this._queue.push({ id, fn, resolve, reject });
        });

        this._drain();
        this.emit('enqueued', { id });

        // Attach background handler so unhandled promise warnings don't fire
        p.catch(() => { });
        return id;
    }

    /**
     * Get a job entry by ID.
     * @param {string} id
     * @returns {import('./models').JobEntry|null}
     */
    get(id) {
        return this._jobs.get(id) || null;
    }

    /**
     * Get all jobs as an array.
     * @returns {import('./models').JobEntry[]}
     */
    getAll() {
        return Array.from(this._jobs.values());
    }

    /** Update a job's fields. */
    _update(id, fields) {
        const entry = this._jobs.get(id);
        if (!entry) return;
        Object.assign(entry, fields);
    }

    /** Try to run the next queued task if capacity allows. */
    _drain() {
        while (this._running < this._maxConcurrent && this._queue.length > 0) {
            const { id, fn, resolve, reject } = this._queue.shift();
            this._running++;
            this._update(id, { status: 'running', startedAt: Date.now() });
            this.emit('start', { id });

            fn(id)
                .then((result) => {
                    this._update(id, {
                        status: 'done',
                        progress: 100,
                        doneAt: Date.now(),
                        outputPath: result.outputPath || null,
                    });
                    this.emit('done', { id, result });
                    resolve(result);
                })
                .catch((err) => {
                    this._update(id, {
                        status: 'error',
                        doneAt: Date.now(),
                        error: err.message || String(err),
                    });
                    this.emit('error', { id, error: err });
                    reject(err);
                })
                .finally(() => {
                    this._running--;
                    this._drain();
                });
        }
    }

    /**
     * Update the progress of a running job.
     * @param {string} id
     * @param {number} percent  0-100
     */
    updateProgress(id, percent) {
        this._update(id, { progress: Math.min(100, Math.max(0, percent)) });
        this.emit('progress', { id, progress: percent });
    }

    /** Remove jobs older than TTL. */
    _cleanup() {
        const cutoff = Date.now() - this._jobTTL;
        for (const [id, entry] of this._jobs) {
            if (['done', 'error'].includes(entry.status) && entry.doneAt < cutoff) {
                this._jobs.delete(id);
            }
        }
    }

    /** Graceful shutdown. */
    destroy() {
        clearInterval(this._cleanupInterval);
    }
}

module.exports = new JobQueue();   // Export a singleton
module.exports.JobQueue = JobQueue; // Also export class for testing
