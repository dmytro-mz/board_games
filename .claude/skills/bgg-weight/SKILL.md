---
name: bgg-weight
description: Look up the BoardGameGeek complexity weight and average rating for a game (GameSpec.weight and GameSpec.rating, the chips on a game tile). Use when adding a game or updating weights or ratings.
---

`GameSpec.weight` (0–5, two decimals) and `GameSpec.rating` (BGG average rating, 0–10, two decimals; the tile shows one
decimal and the tiles are sorted by it) are set in each `src/<game>/web/spec.py`. Take it from BGG itself, for the exact
edition we implement (e.g. the 1999 Lost Cities card game, Ticket to Ride: *Europe*); aggregator sites and web search
are stale. `curl` and the XML API fail (Cloudflare 403 / token 401), but the preview browser works:

1. `preview_open` any `https://boardgamegeek.com/boardgame/<id>`; wait ~6 s until the "Just a moment…" page clears.
2. Find ids: `fetch("/geeksearch.php?action=search&objecttype=boardgame&q=<name>")` and regex the HTML for
   `href="/boardgame/(\d+)/<slug>"` (the JSON `/search/boardgame` endpoint now returns HTML).
3. Read weight and rating: `fetch("/boardgame/<id>")` and regex the HTML for `"avgweight":"1.2238"` and
   `"average":"6.85993"` (`/api/geekitems` has neither). Round to two decimals. Check that the weight matches the one in
   the spec (or looks right) to be sure it is the same edition. Run at most 3–4 fetches per `preview_evaluate` call (15 s limit).
