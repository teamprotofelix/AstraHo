# Companion local data — Draft

The independent astra.companion.v1 key stores version 1, favorites (catalog IDs), recents (catalog IDs and UTC ISO timestamps, deduplicated and bounded), and recordJourneys. Existing astra.preferences.v1 is unchanged. Local data is not sent to a server. Different origins have different local data.

Recent journeys mean trusted portal link activations, not external site arrival. Hover and focus do not record a visit. Clearing favorites and recents asks for confirmation. Storage access or quota errors are reported, and unknown schema versions are preserved. Storage events refresh other tabs; each mutation rereads storage. Truly simultaneous cross-tab writes are not transactional and require further verification.

The current schema and unit tests cover normalization, future versions, failed storage, opt-out and sequential multi-tab writes. Runtime UI text is currently in the component's three-language dictionary; integration into the existing i18n source is pending.
