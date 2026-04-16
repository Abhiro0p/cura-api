'use strict';

/**
 * Central error handling middleware.
 * Turns thrown errors into consistent JSON responses.
 */
// eslint-disable-next-line no-unused-vars
function errorHandler(err, req, res, _next) {
    const status = err.status || err.statusCode || 500;
    const message = err.message || 'Internal Server Error';

    if (process.env.NODE_ENV !== 'test') {
        console.error(`[ERROR] ${req.method} ${req.path} -> ${status}: ${message}`);
        if (status >= 500) console.error(err.stack);
    }

    res.status(status).json({
        error: true,
        status,
        message,
        ...(process.env.NODE_ENV === 'development' && { stack: err.stack }),
    });
}

/**
 * Validate that required fields exist in req.body or req.query.
 * @param {string[]} fields
 * @param {'body'|'query'} source
 */
function requireFields(fields, source = 'body') {
    return (req, res, next) => {
        const missing = fields.filter((f) => {
            const val = req[source][f];
            return val === undefined || val === null || val === '';
        });
        if (missing.length) {
            return res.status(400).json({
                error: true,
                status: 400,
                message: `Missing required ${source} fields: ${missing.join(', ')}`,
            });
        }
        next();
    };
}

module.exports = { errorHandler, requireFields };
