# Akashic Intelligence — v2.7.0 review candidate (incomplete)
Public source catalogs remain authoritative. The build derives 24 records (six official links, eight realms, six realm relations, one public simulation character, one continuity and two sources), 48 explicit graph edges and three language indices. The public static catalog, graph, indices and SHA-256 manifest live in generated/akashic; the browser validates digests and index agreement. No private archive or conversation is read.

Five localized views, deterministic multilingual ranking, basic filters, bounded result pages, source links, graph camera buttons, local favorites/recent records, direct links and bidirectional Atlas/Family navigation are implemented. Chronicle and Canon Observatory show honest empty states; no fabricated dates or conflicts. The visual asset is original decorative SVG, not a canon image.

Run npm run build, npm run validate, npm test and npm run test:e2e. The new browser test defines 270 combinations; actual CI evidence is separate.

Remaining scope: complete type schemas and future populated collections; real edition/history and chronology data; rich graph interaction, touch/pinch, more filters and highlighting, full personalization controls, 1,000-record benchmark, 300-second soak, Lighthouse comparison, WebP backgrounds and README screenshots, dedicated 2.6→2.7→2.6→2.7 rollback verification. This is not production-ready. Do not merge without final owner approval and verification.

Review fixes: preserve existing external-link policy in generated fallbacks; correct shared HTTP handler wiring; add real v2.6/v2.7 release transitions and offline favorites checks; add 1,000-record synthetic search benchmark; graph pointer drag/pinch; reject unsafe detail URLs and invalid record IDs. CI execution still required. No test assertions relaxed.
