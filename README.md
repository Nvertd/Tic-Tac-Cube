# Tic Tac Cube

*Made by Nvertd with Claude*

Online tic tac toe in three dimensions, for two friends.
Play at https://nvertd.github.io/Tic-Tac-Cube/

- The cube is 4×4×4 or 5×5×5, with gravity on or off. The host chooses in the room.
- Fill a straight line across the whole cube to win. Any direction counts.
- With gravity, a piece drops to the lowest empty cell of its column.
- After the first piece, the second player can take it over instead of playing.
- Add a bot if you are on your own. It has 5 levels, and **Advanced** sets each of its traits.
- When every line holds pieces of both players, the game is a draw.

## Now

- 2 players, or one player and a bot.
- Turn the cube freely, separate it into layers from any of three directions, pick a layer and play.
- In English, Traditional Chinese and Japanese.
- Rooms open by link, QR code or a 5-character code. There are no accounts. Whoever drops out returns to
  the same seat from the same browser, and play waits for them.
- Works on phones and computers, in dark or light mode.

## So far

Started on 22 December 2026 as a 3D follow-up to Super Tic Tac Toe. An early flat drawing of the picked layer
made way for playing inside the 3D view. Bots came next, then Traditional Chinese and layers that move apart
near the mouse. Japanese followed on 27 December.

The icon beside the build number in the game opens the full change log.

## Next

Nothing is planned right now. Changes come from playing it.

## Hosting

The page in `docs/` is served by GitHub Pages (`main`, `/docs`). A Cloudflare Worker with
one Durable Object per room checks every move. Its address is in `docs/config.js`.

## Try it on your computer

    npm install
    npm run dev      # needs Node 22+

Open the address it prints in two tabs. Each tab is a separate player.

## Where things are

| File | What it does |
|---|---|
| `docs/game.js` | Rules only |
| `docs/cube.js` | The 3D view |
| `docs/bot.js` | The bot; it thinks in the host's browser |
| `docs/traits.js` | The bot's traits and the presets for levels 1 to 5 |
| `docs/room.js` | The referee: players, settings and turns |
| `docs/net.js` | Connection to the game server |
| `docs/app.js`, `docs/style.css` | Interface |
| `docs/strings.js` | All text |
| `docs/changes.js` | The change log behind the icon beside the build number: add what players would notice, with build `'new'` |
| `docs/addressbar.js` | Keeps the address bar shrunk on iPhones |
| `docs/tips.js` | Quick labels on hover |
| `docs/debuglog.js` | Debug mode's log, one entry per game |
| `docs/names.js` | Random player names |
| `worker/index.js` | Cloudflare wrapper around `room.js` |

After changing anything in `docs/`, run `npm run stamp` so browsers load the new files
straight away. Tests: `npm test`.

`docs/vendor` holds three.js (MIT; only the parts used here, bundled with esbuild),
qrcode-generator (MIT, Kazuhiko Arase) and the Red Hat Display font.
