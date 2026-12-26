/* The only way to reach the directory. The place is only a request, and Cloudflare only listens to it the first
   time it is ever touched, so every caller has to come through here. 'oc' = Oceania. */
const HINT = { locationHint:'oc' };
export const directory = env => env.DIRECTORY.get(env.DIRECTORY.idFromName('all'), HINT);
