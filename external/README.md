# External mods merged into the build

Byte-exact copies of third-party mods that a book merges (`external_ai` in the book, `tools/emit_external_ai.mjs`). Never edit a file here:
each folder is the record of what was measured, pinned by its layout fingerprint (every file's path and size), and `.gitattributes` keeps
line endings untouched. A change to the merged text is made in the book's build and recorded in the book. A new release of a mod goes into a
new folder beside the old one. How the copies follow a game update or a new release of their own: ON_GAME_UPDATE.md §2.1.1.

| folder | the mod | written for | taken | layout_sha | used by |
|---|---|---|---|---|---|
| `kuromi_ai_8.0/` | Kuromi's AI 8.0, by Kuromi (Steam Workshop item 3227982912) | game 1.15.0 (his changelog) | the Workshop copy of 2026-11-28 20:18, frozen 2026-11-29 | `4cf0608476f1e579` | `1.2.d6a`–`1.2.d17.2`, the canon from 2026-12-18 to 12-24 (BALANCE_FRAMEWORK §10.157) |
| `kuromi_ai_8.1/` | Kuromi's AI 8.1, by Kuromi (the same item; uploaded 2026-12-23 12:02 UTC, manifest 4219472065847256442) | game 1.15.3 (his changelog) | the Workshop copy of 2026-12-24 08:15, frozen the same day | `b2b5d3a86f2d9610` | `1.2.d18`, the canon since 2026-12-24 (§10.175) |

Kuromi gave the mod's author his permission on 2026-12-17 to use his work in full, with credit. The mod's licence is unchanged.
On 2026-12-25 he told the author that he considers his work free to use by anyone, so the licence makes no exception for it.
