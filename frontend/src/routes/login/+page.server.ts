import { googleConfigured } from '#lib/server/auth/auth.js';

export const prerender = false;

// Dedicated auth bot. MNPostingBot belongs to ptb-mn and must not be used here.
const BOT_USERNAME = 'MilitaerBot';

export const load = () => ({ bot: BOT_USERNAME, google: googleConfigured() });
