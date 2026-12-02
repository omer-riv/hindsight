// The Cloudflare Worker for Hindsight: /api/hindsight runs games with friends
// and the daily challenge (worker/room.ts), and everything else is the built
// page in dist/.
import { HindsightRoom, handleHindsight, type HindsightEnv } from './room';

export { HindsightRoom };

export interface Env extends HindsightEnv {
  /** The built page in dist/, bound by "assets" in wrangler.jsonc. */
  ASSETS: { fetch(request: Request): Promise<Response> };
}

export default {
  async fetch(request: Request, env: Env): Promise<Response> {
    const { pathname } = new URL(request.url);
    if (pathname === '/api/hindsight' || pathname.startsWith('/api/hindsight/')) {
      try {
        return await handleHindsight(request, env, pathname);
      } catch (err) {
        console.error(err);
        return new Response(JSON.stringify({ error: 'Hindsight is unavailable' }), {
          status: 500,
          headers: { 'content-type': 'application/json; charset=utf-8' },
        });
      }
    }
    return env.ASSETS.fetch(request);
  },
};
