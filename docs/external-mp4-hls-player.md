# HXX external MP4/HLS player

A standalone player route is available at `/player.html`.

## Open a video

- MP4: `/player.html?src=https%3A%2F%2Fmedia.example%2Fclip.mp4&title=Video`
- HLS: `/player.html?src=https%3A%2F%2Fmedia.example%2Fmaster.m3u8&title=Video`

The player uses the browser's native MP4 playback and native HLS where available, with hls.js as the HLS fallback.

## Integration contract

A catalog card can link to `/player.html` and pass a URL-encoded, absolute HTTP(S) media URL in `src`. The title is optional. Do not place provider credentials or private signing keys in frontend code.

## Source limitations

Embedding does not defeat DRM, authentication, expiring signatures, hotlink protection, geo restrictions, or provider terms. Progressive MP4 needs a valid direct media response (preferably byte-range support). hls.js requires the provider's HLS playlist and segments to permit cross-origin requests; Safari may use native HLS. The page deliberately does not proxy, scrape, download, or rewrite third-party streams.

The page does not autoplay. It accepts only HTTP(S) URLs and leaves playback to explicit user interaction. The catalog/API still needs to supply a media URL for each video; this standalone route does not automatically import external repositories or populate the catalog.
