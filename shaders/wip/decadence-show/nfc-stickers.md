# Decadence stickers

NFC stickers that open Sands of Eternity on the phone of whoever taps them. They are written with
`nfc-writer.html`, which opens on this set.

| part | where |
|---|---|
| on the sticker | `https://2cb.pw/sands/<slug>`, under 40 bytes, so it fits an NTAG213 (144 bytes) |
| starters | `nfc-starters.json`: the story, its six acts, a midnight countdown |
| numbered variants | `nfc-variants.json`: `sands/1`, `sands/2` and so on |
| redirects | the 2cb.pw KV namespace, written and checked by `scripts/nfc/short-links.mjs` |

- **The links leave out `decadence-roomlight` and `decadence-taprec`.** A stranger's phone is asked for
  the mic only, never the camera, and nothing records.
- **Numbers and names are fixed once written.** Add new ones at the end.
- **They point at the `decadence-show` preview** until the visual is on production. Redirects are 301 and
  cached for a year on each phone, so a phone that tapped early keeps the preview address. Keep that
  branch.

After the visual is on production, move the stickers over (from WSL, where wrangler is logged in):

```
node scripts/nfc/short-links.mjs shaders/wip/decadence-show/nfc-starters.json --origin https://visuals.beadfamous.com
node scripts/nfc/short-links.mjs shaders/wip/decadence-show/nfc-variants.json --origin https://visuals.beadfamous.com
```
