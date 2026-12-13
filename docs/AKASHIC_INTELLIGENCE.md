# Akashic Intelligence — v2.7.0 development foundation (incomplete)
The initial foundation derives public records from the six official links, Atlas and Family. It never reads a private archive or conversation. Existing classifications are retained; name matching never merges entities. Source identity uses exact URL and edition. The existing source catalogs remain authoritative.

Implemented in this development increment: public-only derivation, stable namespaced record IDs, explicit graph references, local multilingual deterministic ranking, compound basic filters, bounded results, a standalone static JSON generator, and regression test definitions. Unsupported populated collections fail closed until their projection is implemented.

Run `node tools/build-akashic.mjs` to generate the catalog, graph, three language indices and SHA-256 resource manifest; use `node tools/build-akashic.mjs --check` for reproducibility checks after generation. The generator is not yet wired into the existing build or precache. Generated files are not committed in this increment.

Not implemented or verified: complete schemas and all record types; edition history, conflict and chronology views; portal UI, graph controls, source ledger, storage, deep links, cross-module integration, actual graphics, PWA/rollback, browser matrices, performance/soak, public HTTPS preview. This is a foundation draft, not a release or a deployment candidate. Existing release metadata and website remain v2.6.0.
