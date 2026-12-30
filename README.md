# Instagram Popup Toggle

<img src="icons/on-128.png" alt="Instagram Popup Toggle icon" width="64" align="right">

A lightweight, dependency-free Manifest V3 browser extension that dismisses intrusive Instagram login and sign-up pop-ups on publicly available pages so you can browse normally.

## Features

- Detects recurring login prompts as Instagram updates the page, without continuous polling.
- Restores scrolling and interaction when a dismissed prompt leaves the page locked.
- Keeps ordinary public post and reel links usable on profile grids.
- One-click toolbar toggle: an Instagram-gradient camera with a green check means enabled on Instagram; a gray camera means disabled or unavailable on the current site.
- Leaves dedicated login pages, unrelated dialogs, menus, and normal browser link behavior alone.

## Installation

This extension is distributed as source code, not through a browser store. It requires a Chromium-based desktop browser with Manifest V3 and unpacked extension support.

1. [Download the ZIP](https://github.com/papa-promise/instagram-popup-toggle/archive/refs/heads/main.zip) and extract it, or clone this repository:
   ```sh
   git clone https://github.com/papa-promise/instagram-popup-toggle.git
   ```
2. Open the extensions manager:
   - Chrome, Brave, Chromium, and compatible browsers: `chrome://extensions`
   - Microsoft Edge: `edge://extensions`
3. Enable **Developer mode**, click **Load unpacked**, and select the extracted folder containing `manifest.json`.
4. Pin the extension to the toolbar if desired. Refresh any Instagram tabs that were already open.

No build step, package installation, or API key is required. To update, replace the files in the same folder (or run `git pull`), reload the extension in the extensions manager, and refresh Instagram.

## Usage

The extension is enabled by default. On an Instagram tab, click the toolbar icon to enable or disable it; your preference is stored locally and applies across Instagram tabs. On other sites, the icon stays gray and clicking it does not change your preference.

| Enabled on Instagram | Disabled / other sites |
| :---: | :---: |
| <img src="icons/on-48.png" width="32" alt="Enabled"> | <img src="icons/off-48.png" width="32" alt="Disabled"> |
| Instagram-gradient camera + green check | Gray camera |

## How it works

The content script runs only on Instagram. A `MutationObserver` watches DOM changes and schedules a scan on the next animation frame. The script identifies login/sign-up dialogs, hides their overlays, and repairs page locks while preserving unrelated UI. When disabled, it disconnects the observer and restores its changes. The Manifest V3 service worker manages the toolbar state per tab and the local preference. A small site-scoped status script confirms whether the current tab is supported, without requesting access to other sites.

It is a client-side UI extension, not a scraper, downloader, or Instagram API client. It cannot grant access to private posts, authenticate on your behalf, or retrieve content Instagram does not make available to your browser. Instagram may change its markup at any time.

## Privacy and permissions

- **Storage:** saves the enabled/disabled setting in your browser.
- **Site access:** runs on `instagram.com` and `www.instagram.com` only.
- No external servers, analytics, account credentials, or data collection by the extension.
- No dependencies or background network requests from the extension.

## Contributing

Bug reports and pull requests are welcome, including contributions from coding agents. Please include the browser/version, steps to reproduce, and expected versus actual behavior. Keep fixes focused and preserve normal login, navigation, and unrelated dialogs. Run the dependency-free toolbar regression tests with `node tests/tab-icon.test.cjs`. See [AGENTS.md](AGENTS.md) for a short source map and testing checklist.

This is an independent project and is not affiliated with Instagram or Meta.
