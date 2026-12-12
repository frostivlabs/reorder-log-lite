# Reorder Log Lite

A free, offline app that tracks counts and low-level reorder alerts. Keep a list of materials, record what you buy and what you make, and always know how many of each item you can make right now and what to reorder.

It is one HTML file. No install, no account, no network calls. Your data stays in your browser on your device.

![status](https://github.com/frostivlabs/reorder-log-lite/actions/workflows/ci.yml/badge.svg)

## Try it

Download `index.html` and open it in any browser.

## What it does

- Materials with unit, quantity on hand, reorder level, supplier and average cost
- Record a purchase: the count goes up and the average cost updates from what you really paid
- Items with a recipe (materials and amounts per item) and a live cost per item
- Record a batch: materials are deducted automatically, and it refuses if you are short
- Record a sale or gift: the finished count goes down
- Dashboard: what is running low (with a copyable shopping list) and how many of each item you can make now

## Free vs full

| | Free (this repo) | Full |
| --- | --- | --- |
| Materials | up to 12 | unlimited |
| Items | up to 3 | unlimited |
| Purchases, batches, sales, dashboard | yes | yes |
| Saved on your device | yes | yes |
| History log | no | yes |
| CSV import and export | no | yes |
| Backup and restore | no | yes |

The full version is a one-time purchase, no subscription: [frostiv-labs.pages.dev](https://frostiv-labs.pages.dev).

## Your data

Data is saved in this browser's local storage. Clearing browser data, or opening the file in a different browser or from a different folder, starts with an empty shop. The free version has no backup feature, so avoid clearing site data.

## Develop

```
npm test        # unit tests (Node 20+, no dependencies)
npm run build   # regenerates index.html from src/
```

`src/core.cjs` holds the logic and `src/template.html` the interface. Do not edit `index.html` by hand; CI fails if it differs from the build.

## License

MIT. See `LICENSE`.
