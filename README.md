# Sentra website

Marketing site for **Sentra** (formerly Stock-Hours Guard): one view call that tells any contract whether a stock token's market is open, halted, mid-split, stale or fake.

Plain HTML, CSS and JavaScript. No build step, no dependencies, fonts self-hosted.

## Pages

| Path | What's on it |
|---|---|
| `/` | Before/after hero (drag the knob), live NYSE vs chain clocks, liquid-melt "4:00" section, exploded view of `check()`, eight scenarios, mini board |
| `/how` | Weekend scrubber (Fri 3:30 PM → Mon 9:45 AM), the six sources, sentinel quorum you can break, copycat scanner |
| `/playground` | Every condition as a switch or slider; verdict, reason bits, generated Solidity and keeper JSON |
| `/board` | Split-flap departures board, live or time-travelled, with demo events |
| `/developers` | Code tabs (Solidity, vault, Uniswap v4 hook, viem, keeper JSON) and a bit calculator |

The check rules in `assets/js/engine.js` mirror the contract's 13 reason bits. The session logic follows the real NYSE calendar (holidays and early closes for 2026–2027 are listed there; add 2028 when it's published).

## Deploy on Vercel

1. Push this folder to a GitHub repo (or a `site/` folder inside your existing repo).
2. On vercel.com: **Add New → Project →** import the repo.
3. Framework preset: **Other**. Build command: leave empty. Output directory: `.` (or `site` if it lives in a subfolder; set that as the Root Directory).
4. Deploy. `vercel.json` turns on clean URLs, so `/how` serves `how.html`.

Or from a terminal: `npx vercel` inside this folder, then `npx vercel --prod`.

## Preview locally

```bash
python3 -m http.server 8090
```

Then open `http://localhost:8090/index.html`. Inner links use clean URLs (`/how`), so on a plain static server open the `.html` files directly, or use `npx vercel dev`.

## Edit points

- GitHub link: `REPO` at the top of `assets/js/common.js`.
- Footer and disclaimer copy: `assets/js/common.js`.
- Demo thresholds (1 h feed age, 150 bps, 2-of-3 quorum): `LIMITS` in `assets/js/engine.js`.
- Social image: `assets/og.png` (1200×630).

Brand note: per Robinhood Chain's builder guidelines, the site says "stock tokens", never uses "Robinhood Chain" in the product name, and carries a non-affiliation line in the footer.
