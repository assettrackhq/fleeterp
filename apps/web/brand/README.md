# Brand sources

Not served. These are the SVGs the raster assets in `public/` are rendered
from — `public/favicon.svg` is both source and served file, and these two cover
what it cannot: a full-bleed square for maskable home-screen icons (Android
crops a rounded icon again) and the 1200×630 card link unfurlers show.

Re-render after editing any of them:

```sh
cd apps/web
rsvg-convert -w 180 -h 180 public/favicon.svg -o public/apple-touch-icon.png
rsvg-convert -w 192 -h 192 brand/maskable.svg -o public/icon-192.png
rsvg-convert -w 512 -h 512 brand/maskable.svg -o public/icon-512.png
rsvg-convert -w 1200 -h 630 brand/og.svg      -o public/og-image.png
for s in 16 32 48; do rsvg-convert -w $s -h $s public/favicon.svg -o /tmp/f$s.png; done
magick /tmp/f16.png /tmp/f32.png /tmp/f48.png public/favicon.ico
```

Colours are the theme's own: `--primary` (`#c65105`), the dark background
(`#1a181b`) and its foregrounds. An SVG cannot read a CSS variable from the
document, so these are the one place a literal is allowed — change them with
`src/styles/theme.css`, not on their own.
