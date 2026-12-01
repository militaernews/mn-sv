import { googleConfigured } from '#lib/server/auth/auth.js';

// Static: `next`, `error` and `rid` are read in the browser, and the env flags are known at build time.
export const prerender = true;

// Dedicated auth bot. MNPostingBot belongs to ptb-mn and must not be used here.
const BOT_USERNAME = 'MilitaerBot';

export const load = () => ({ bot: BOT_USERNAME, google: googleConfigured() });
