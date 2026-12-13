# HXX MP4/HLS playback integration

## Catalog playback

The HXX homepage renders catalog cards from the Supabase RPC `hxx_search_catalog`. Selecting a card opens its in-page detail view and loads the associated source into the embedded player.

The public catalog RPC returns metadata only; it does not expose stream URLs. When a catalog row has `rights_status = approved_stream`, the page requests `/functions/v1/hxx-playback-api?id=<catalog-id>` using the signed-in user's Supabase access token. The Edge Function validates the session, publication state, stream approval, rights holder, license reference, evidence URL, rights expiry, and HTTPS URL before returning a playback URL.

The homepage detects `.m3u8` paths and uses native HLS where available or hls.js where supported. Other approved direct media URLs are passed to the HTML5 video element as MP4. Playback requires a signed-in account and an eligible catalog record.

## Standalone player

`/player.html` is a separate manual test page for a direct HTTP(S) media URL:

- MP4: `/player.html?src=https%3A%2F%2Fmedia.example%2Fclip.mp4&title=Video`
- HLS: `/player.html?src=https%3A%2F%2Fmedia.example%2Fmaster.m3u8&title=Video`

Do not link protected catalog cards directly to this standalone route: it accepts a supplied URL and is not the authenticated catalog playback flow.

## Source limitations

Embedding does not defeat DRM, source login, expired signatures, hotlink protection, geo restrictions, CORS restrictions, or provider terms. Progressive MP4 needs a valid direct media response (preferably byte-range support). hls.js requires the provider's HLS playlist and segments to permit cross-origin requests; Safari may use native HLS. The player does not proxy, scrape, download, or rewrite third-party streams.

External catalog imports remain a separate process. Imported metadata does not become publicly visible or playable until the HXX catalog's publication and rights checks pass.
