# ASTRA Companion

The app shell is available in Korean, English and Japanese after the offline readiness indicator confirms its cache is complete. The Offline Sanctuary includes a map shortcut and its own WebP illustration. External destinations still require their own connection. Favorites and recent link activations stay in browser storage.

## Install and update

Chromium-family browsers can use the in-page install button when available, or the browser's install menu. On Safari for iOS, use Share and Add to Home Screen. The manifest uses official ASTRA artwork for the standard and maskable icons. The Apple touch icon uses the same artwork.

The active worker serves its own release, including while online. When the update notice appears, close all old controlled ASTRA tabs and app windows to allow the new worker to activate. If a deployment or rollback is incomplete, the current worker keeps serving its verified release.

Rolling back to v2.2.0 uses a [replacement service worker](DEPLOYMENT.md#pwa-이전-버전으로-롤백). Once the last controlled tab or app closes, the replacement clears the Companion caches and reloads same-origin files from the network for existing registrations. Favorites and journey settings are available when Companion is deployed again.

## Cache and personalization

`npm run build` records Git blob SHA-1 identifiers for every runtime resource. The worker verifies the response bytes before populating an origin-scoped, release-specific cache. These hashes detect inconsistent deployment files. Publisher authentication relies on HTTPS and the site's deployment controls.

Use **Repair offline content** while online to restore missing resources for the current release. Repair verifies the missing files before adding them and leaves local favorites and journey settings intact. If the site has already switched releases, install the new release through the update flow.

## Living Yggdrasil release transition

The optional graphics module remains part of the verified app shell. ASTRA_STATUS now reports the release cache identity and missing paths; status requests are tied to the controller that sent them and refreshed on controller changes, readiness, page restore and visibility. The real archived-release test checks that the last old tab retains its old controller, then checks the new document after activation and reload, hashes all cached resources, checks the served app module, verifies offline mode and preserves Companion/theme settings in both directions. No forced skipWaiting is introduced. CI failure diagnostics are written to test-results.

The transition test waits for each tab's own registration view to reflect the waiting worker, then verifies the target worker retires the old cache before reopening. It requires the correct controller on the initial navigation and again after reload. Both constellation WebP assets are required cache entries and are decoded while offline.
