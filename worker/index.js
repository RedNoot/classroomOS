/* The set-up release: the same static site, plus the empty storage class. Cloudflare can't roll back past a version that
   adds a Durable Object class, so it goes live by itself. The My apps release fills it in. */
import { DurableObject } from 'cloudflare:workers';
export class Directory extends DurableObject {}
export default { fetch: () => new Response('Not found', { status:404 }) };
