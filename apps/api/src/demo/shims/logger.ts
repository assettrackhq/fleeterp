type Log = (fields: object | string, message?: string) => void;

const to =
  (write: (...values: unknown[]) => void): Log =>
  (fields, message) =>
    typeof fields === 'string' ? write(fields) : write(message, fields);

// Stands in for lib/logger.ts in the demo build: pino writes to a stream the
// browser does not have, and the console is where a visitor would look.
export const logger = {
  debug: to(console.debug),
  info: to(console.info),
  warn: to(console.warn),
  error: to(console.error),
  child: () => logger,
};
