# Public assets

Served as-is at the site root: the icons, the web app manifest and `robots.txt`.

`favicon.svg` is the mark the sidebar and the login screen draw — a rounded
square in `--primary` with the initials in white. Everything else raster is
rendered from it or from the sources in [`../brand`](../brand/README.md), which
carries the commands.

`favicon.ico` is still here because Safari before 16.4 and most link unfurlers
ignore an SVG icon, and because a crawler asks for `/favicon.ico` whatever the
markup says.
