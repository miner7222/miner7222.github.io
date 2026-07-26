# Personal Documentation Page

This repository is a static site for GitHub Pages.

Run the generator after changing page content or the shared LTBox navigation:

```powershell
node scripts/build.mjs
node scripts/build.mjs --check
```

The generator keeps the LTBox sidebar consistent, includes the shared client script on every page, and records an ISO update time for each article. The browser formats that timestamp in the reader's local time.
