# Contributor guide

Instagram Popup Toggle is a dependency-free Chromium Manifest V3 extension for dismissing intrusive public-page login prompts and restoring normal browser interaction.

## Source map

- `manifest.json`: extension metadata, permissions, site scope, and entry points.
- `content.js`: event-driven DOM observation, prompt recognition, reversible UI changes, and ordinary public link handling.
- `background.js`: toolbar toggle, local storage, and per-tab icon state.
- `status.js`: Instagram-only messaging for toolbar state.
- `icons/`: PNG toolbar and extension icons.

## Changes and testing

- Keep UI text, code comments, documentation, and commit messages in English.
- Do not expand host permissions, collect data, add network requests, or introduce unnecessary dependencies.
- Keep changes narrowly scoped and reversible; preserve legitimate dialogs and intentional login.
- Verify syntax with `node --check content.js` and `node --check background.js`.
- Load the unpacked extension in a Chromium browser; test enabled/disabled state, recurring overlays, scrolling, ordinary post links, and unrelated dialogs. Use public pages or synthetic fixtures; do not assume public content is always accessible.
- Report browser version, reproduction steps, and what was actually tested in issues and pull requests.
