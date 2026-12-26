/* Unhandled errors go to AppReporter (through the REPORTER service binding), then are rethrown as before.
   Ids and codes are hidden from paths; no headers or bodies are sent. */
import { reporting } from './app-reporter-worker.js';

export const reporter = reporting({
  app:'classroomos', version:env => env.APP_VERSION,
  scrubPaths:[[/\/(classes|students|bin)\/[^/]+/g, '/$1/:id']],
});
