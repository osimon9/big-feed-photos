# Big Feed Photos

A small Firefox extension for Instagram™ on the desktop: click a photo in your feed to see it large, without opening the profile first.

![A small feed photo on the left, the same photo filling the window after one click on the right](images/screenshot.png)

## Usage

- **Click** a feed photo to open it, in the largest size the feed provides.
- **Click anywhere, press Esc or ×** to close it.
- **‹ ›** or the **arrow keys** move through posts with several photos. Videos are skipped.
- **Double click** still likes the post.

It only acts on the home feed. Profiles, videos and stories are unchanged.

## Try it from source

Requires Firefox 142 or later.

1. Open `about:debugging#/runtime/this-firefox`.
2. Choose "Load Temporary Add-on…" and select `extension/manifest.json`.
3. Reload Instagram.

Firefox removes temporary add-ons when it restarts.

## Build

```bash
npx web-ext build -s extension
```

## Privacy

The extension collects and sends no data. It runs only on `www.instagram.com` and loads photos from the same addresses Instagram's page already provides.

## Deutsch

Kleine Firefox-Erweiterung: Ein Klick auf ein Foto im Instagram-Feed zeigt es groß an. Schließen mit Klick, Esc oder ×, blättern mit ‹ › oder den Pfeiltasten. Es werden keine Daten gesammelt.

## License

[MIT](LICENSE)

Unofficial project, not affiliated with or endorsed by Meta. Instagram is a trademark of Meta Platforms, Inc.
