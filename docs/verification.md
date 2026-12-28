# QueueKit v1.0 release verification

Date: December 29, 2026 (India local time).

- Node.js 24.24.0: 14/14 deterministic unit tests passed; production build passed.
- Chrome/Chromium 158.0.1 and Puppeteer Core 26.3.0 using production static local build.
- Demo and fresh workspace isolation; duplicate desk error; independent A-001 / A-002 and B-001 token sequences; FIFO, currently-called gate, served and no-show behavior; actual display contents; inspected downloadable aggregate CSV (header, two desk rows, total; three issued, two served, one no-show; no ticket codes).
- Reload preserved workspace; switching back to synthetic demo did not delete the newly created workspace.
- 320/360/390/768 CSS pixel viewport no horizontal overflow; mobile menu opened and closed.
- Service worker activated; offline reload and retained sessions navigation passed.
- No browser page errors.
- Four actual screenshots captured during executing browser tests.

- Public production https://queuekit-six.vercel.app/ returned unauthenticated HTTP 200, intended CSP, and the exact local tested model.js SHA256. Cloud browser opened the synthetic operator desk (5 waiting, 2 called, 2 served, mean 3m 30s) and the public board with A-003 / C-001 called and next tokens visible.

Physical device PWA installation/standalone launch, fullscreen hardware display, screen-reader audit and multiple browser engines are not independently verified. No real participant data was used.
