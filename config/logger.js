const pino = require('pino');
const logger = pino({
    level: process.env.LOG_LEVEL || 'info',
    base: { pid: process.pid },
    redact: {
        paths: ['req.headers.authorization', 'password', 'token'],
        placeholder: '[REDACTED]',
    },
});

module.exports = logger;
