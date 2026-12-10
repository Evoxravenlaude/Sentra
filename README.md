# Sentra website

Product site for **Sentra**: one call that tells any contract whether a stock token's market is open, the stock is halted, a corporate action is in flight, the feed is stale, or the token is fake.

Plain HTML, CSS and JavaScript, plus one Vercel serverless function. No build step and no npm install. Fonts are self-hosted.

## Live data

`/api/market` (in `api/market.js`) reads Robinhood Chain's public, read-only pricing API (`https://api.robinhood.com/rhj/`) and returns one compact payload covering every stock token on chain 4663. For each token it includes:

- bid and ask
- trading halts
- corporate actions in progress
- the multiplier, and any pending multiplier
- asset status
- tradability by session
- the official contract address

The upstream API sends no CORS headers, so browsers can't call it directly. The function proxies it and caches the result for 10 seconds at Vercel's edge.

Pages poll it only while visible:

- the home page every 15 s
- other pages every 30 to 60 s

Polling pauses in background tabs. The home chart keeps up to 6 hours of quotes in the visitor's browser (`localStorage`), so the line keeps its shape between visits. Token logos come from Robinhood's public CDN URLs that the same API returns.

If the API is down, the pages say "Live feed unavailable" and fall back to the calendar-only verdict. Nothing is faked.

## Pages

| Path | What's on it |
|---|---|
| `/` | Live price chart and live verdict, real-quote ticker tape, NYSE vs UTC clocks, the closing-bell scroll (dusk-to-night photos with rings), an exploded `check()` showing live readings, eight cases, live mini board |
| `/how` | Weekend scrubber scaled to NVDA's live price, the six sources, the sentinel quorum, a copycat scanner |
| `/playground` | Load any token's live state, then flip conditions; shows the verdict, reason bits, Solidity and keeper JSON |
| `/board` | Split-flap board for every stock token, with a what-if clock and a filter |
| `/developers` | Code tabs, bit calculator, live registry of official contract addresses |

## Look

- **Typeface:** Archivo across its width axis (wide and heavy for display, a light italic counter-line), with Geist Mono for data. This matches Hood Names.
- **Colour:** five palettes (Slate, Brass, Enamel blue, Claret, Onyx), each with a day and a night setting, picked from the paint icon in the nav. The palettes are generated from Hood Names' palette file into `assets/css/themes.css`. The choice is saved per visitor. The default follows the system light/dark setting, in Slate.
- **Photography:** Unsplash, hotlinked from `images.unsplash.com` as Unsplash's guidelines ask, with responsive `srcset` sizes. Credits are in the footer and on full-bleed photos.

## Deploy on Vercel

1. Push this folder to a GitHub repo.
2. On vercel.com: **Add New → Project →** import the repo.
3. Framework preset: **Other**. Leave the build command empty. The output directory is the repo root (or set Root Directory if the site lives in a subfolder).
4. Deploy. Vercel picks up `api/market.js` as a function automatically. `vercel.json` turns on clean URLs, so `/how` serves `how.html`.

## Edit points

- **Contact button:** set `window.SENTRA_CONFIG = { contact: 'mailto:you@domain' }` in a script tag before `common.js`. Until you do, the footer shows "Integrate" instead of "Talk to us".
- **GitHub link:** `REPO` in `assets/js/common.js`.
- **Demo thresholds** (1 h feed age, 150 bps, 2-of-3 quorum) and the NYSE holiday list for 2026–2027: `assets/js/engine.js`. Add 2028 when it's published.

## Performance

These scores come from Lighthouse on a phone profile:

| Page | Performance | Accessibility | SEO |
|---|---|---|---|
| `/` | 100 | 100 | 100 |
| `/playground` | 100 | 97 | 100 |
| `/how` | 98 | 100 | 100 |
| `/developers` | 96 | 100 | 100 |

What keeps it fast:

- Animations run only while their section is on screen: the chart redraws at about 20 fps, and the scroll effects are transform-only.
- Below-the-fold sections use `content-visibility`.
- Fonts are preloaded and photos load lazily at the right size.
- Page changes use the browser's native view transitions.
- Everything respects `prefers-reduced-motion`.

## Brand note

The site says "stock tokens" and never uses "Robinhood Chain" in the product name. The footer carries a non-affiliation line, as Robinhood Chain's builder guidelines require.
