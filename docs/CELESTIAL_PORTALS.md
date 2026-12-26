# Celestial Portals · v2.6.1
## Design
- Image precedes label: official artwork is the primary recognition cue, localized text stays for accessibility and unambiguous navigation. The temple is the featured first tile, not a numerical priority or change to canon.
- Responsive two-column mobile / four-column desktop launcher, calm typography, legible contrast, and wrap-safe preview-actions container with 44px minimum controls. Atlas uses illustrated nodes, visual selection, and compact controls with translated accessible names.
- The same source catalog drives generated HTML, Yggdrasil and Atlas. External links remain ordinary HTTPS links without JavaScript; existing favorites and local storage schemas remain unchanged.
- No additional library, CDN, remote fonts, or real-time 3D engine. Images are pre-rendered local WebP; this is not the planned v2.9 WebGL release.

## Art provenance
The six existing official `fruit-*.webp` files are unchanged. New `portal-*.webp` derivatives are 600×400 centered crops, optimized lossy WebP, and not new canonical artwork. MyrMyL's original official public gate image is copied from [MyrMyL at e56a9cc](https://github.com/teamprotofelix/MyrMyL/blob/e56a9ccb1c458cd7b1a680130dacc31a69c8ad8b/assets/images/gate.webp); its square and 192px image variants support the world tree. The [public site](https://myrmyl.eonia.nexus/) is the catalog destination, and the public README is the Atlas source. No private memory or travel event is published.

## Validation
Run `npm ci`, `npm run build`, `npm run verify`. Prior six destinations and original asset hashes remain checked independently. The current candidate has seven catalog worlds, nine Atlas nodes, seven official-link relations, and additional offline image resources. The archived pre-PWA rollback remains six worlds. Browser tests cover responsive focus and bounds, image decode and visual Atlas links. A main merge requires latest-head CI, visual inspection, and owner approval. Existing v2.7.0 Draft PR #7 should be integrated against the newly approved main and verified again; no branch or preview site dependency is introduced.
