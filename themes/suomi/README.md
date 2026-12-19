# Suomi

`suomi` is the primary Finland-inspired Hugo theme for DeanClatworthy.com. It includes the homepage, about, portfolio, writing archive, article, skills and contact layouts. The legacy `dean` theme remains available as a fallback.

Preview the complete site with Suomi first and Dean available as a fallback:

```sh
hugo server --theme suomi,dean
```

The normal site configuration loads `suomi` first and `dean` as a fallback.

## Footprint

- Minimal page-specific JavaScript: season and daylight controls on the homepage and an inline-video helper on the portfolio
- System fonts only
- Light and dark palettes that follow the operating-system preference until manually overridden; explicit choices persist across visits
- Native radio controls, forms, anchors and `<details>` disclosures
- Sixteen season and time-of-day AVIF scene images with WebP fallbacks; only the active image is loaded
- Native radio-button switching with meteorological seasons based on the Helsinki calendar (winter begins 1 December, spring 1 March, summer 1 June, and autumn 1 September)
- Open the season and light menu beside the pause button to switch scenes. Season choices last 24 hours. Auto follows Helsinki sunrise and sunset, with manual dawn, day, dusk and night overrides until reload.
- Each season lazy-loads its own Canvas 2D overlay when visible. Visitors who prefer reduced motion see the original painting without loading the animation.
- The pause button applies across all scenes. Motion also pauses while the scene is off-screen or the browser tab is hidden.
- Click-to-load Vimeo embeds with local preview images, so third-party video resources load only after interaction
- Separate minified inner-page stylesheet so the homepage does not pay for article, portfolio or skills-page styles
