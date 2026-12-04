import pino from 'pino';

// JSON logs. Only ids, never names, e-mails, tokens, passwords or assignments.
export const log = pino({
	level: process.env.LOG_LEVEL ?? (process.env.NODE_ENV === 'test' ? 'silent' : 'info'),
	base: undefined,
	redact: {
		paths: ['password', 'token', 'email', '*.password', '*.token', '*.email'],
		remove: true
	}
});
