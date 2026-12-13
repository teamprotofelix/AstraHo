# World Atlas — v2.5.0 draft foundation

The six official service references resolve from the existing catalog. ASTRA is a public catalog hub, and ASTERIA-II public bridge is classified SIMULATION from its pinned public README. No private archive content is committed. UNKNOWN means unconfirmed, not unvisited. Initial data: 8 realms, 6 catalog relations, 0 verified travel portals, 0 approved expeditions. No fabricated travel rights or dates.

Schema: schemas/atlas-graph.schema.json; data: data/atlas/graph.json. Python checks schema and references; Node tests verify route policy, cycles, filters and public records. Route search follows portal edges only; invitation routes are conditional.

This is an incomplete development foundation, not a completed v2.5.0 release. Initial SVG UI, static fallback, trilingual labels, catalog/favorite integration and precache wiring are implemented but not yet verified. Public narrative records, full touch gestures, independent Atlas settings, full browser matrix, artwork, screenshots, performance, release version transition and deployment remain unfinished. No production merge.

Target metadata is v2.5.0. A 162-combination browser matrix and actual previous-release upgrade/rollback/redeployment test are wired into verify, not claimed to pass until CI completes. The v2.3.0 → v2.4.0 test continues using the two real archived releases.

Atlas preferences are stored separately in astra.atlas.v1; official favorites remain in Companion. Independent bookmarks, map mode, selection and filter state have validation and reset. Touch users can pan using explicit direction buttons; direct pinch/drag on touch is still not implemented.
