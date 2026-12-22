// The page lives on GitHub Pages and talks to the Cloudflare Worker below.
// Anywhere else (npm run dev, or the Worker's own address) the page and the
// game server share one address.
export const WORKER_URL = location.hostname.endsWith('github.io') ? 'https://tic-tac-cube.nvertd.workers.dev' : '';

// Where connection reports are sent. The player confirms each one on GitHub.
export const REPORT_REPO = 'Nvertd/Tic-Tac-Cube';

// Debug logs go to a separate branch, so saving one never redeploys the site.
export const LOG_BRANCH = 'debug-logs';

// The page that lists every game. The house icon on the home page opens it.
export const GAMES_URL = 'https://nvertd.github.io/Nvertd-Games/';
