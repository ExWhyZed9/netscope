# NetScope v1.0.0

Initial release of NetScope - a beautiful Chrome extension network inspector that works everywhere.

## Features

- **Universal capture** - Monitors HTTP traffic even on pages that block DevTools
- **Dual interception** - Captures both `fetch()` and `XMLHttpRequest` via content script + `webRequest` API
- **Request inspector** - View headers, request/response bodies, timing, and status codes
- **Dark UI** - Modern interface with clean typography and smooth interactions
- **Filter & search** - Filter by URL or request type (XHR, Fetch, Script, CSS, Image, etc.)
- **Recording controls** - Pause/resume capture and clear history
- **Persistent storage** - Requests survive browser restarts (up to 1,000 requests)
- **Copy to clipboard** - One-click copy for any value

## Installation

1. Download and extract `netscope-v1.0.0.tar.gz`
2. Open `chrome://extensions/` in Chrome
3. Enable **Developer mode**
4. Click **Load unpacked** and select the extracted folder

## Known Limitations

- Response bodies are capped at 50KB per request
- Storage quota may trim older requests when full
