# Kanakku AI — offline GST billing, inventory & accounting

Kanakku AI is a desktop (offline) GST billing, inventory and Tally-style accounting app for Indian businesses. It runs on Windows, macOS and Linux with Node.js 22 and built-in SQLite. It needs no internet except for WhatsApp/SMS/email gateways, AI and updates.

*Developed & Powered by Marian Anbu Juwan*

---

## For users

1. Download the latest **`Kanakku-AI-vX.Y.Z.zip`** from [Releases](../../releases/latest) and extract it.
2. Windows: open **`Kanakku AI Control Panel.hta`** → **Install now**. On Mac or Linux, run the launcher.
3. New versions appear inside the app: **Update available → Update now**. Your data is backed up first and never replaced.

Full user guide: [`app/README.md`](app/README.md) · Changes: [`app/CHANGELOG.md`](app/CHANGELOG.md)

## Repository layout

```
Kanakku AI - Windows.bat / Mac.command / Linux.sh     launchers (top of the release ZIP)
Kanakku AI Control Panel.hta                          Windows installer + control panel
READ ME FIRST.txt
app/                                                  the application (Node.js 22, no build step)
  lib/config.js        APP_VERSION lives here
  CHANGELOG.md         release notes — the section for a version becomes its GitHub release notes
  update.json          update source; the release workflow fills in this repository's name
scripts/
  build-release.js     builds dist/Kanakku-AI-vX.Y.Z.zip + .sha256 + RELEASE_NOTES.md
  smoke-test.js        installs a demo company in a temp folder and opens every page
.github/workflows/release.yml   builds, tests and publishes a release when you push a tag
```

## Developing

```bash
cd app
npm ci                      # first time only (node_modules is not committed)
node server.js              # http://127.0.0.1:8484  (data goes to app/data, which git ignores)
node ../scripts/smoke-test.js
```

## Publishing an update

1. Change the code.
2. Bump `APP_VERSION` in `app/lib/config.js`, and `version` in `app/package.json`.
3. Add a `## X.Y.Z — date` section at the top of `app/CHANGELOG.md`. This text is what users see in the app.
4. Commit, tag and push:

   ```bash
   git commit -am "Kanakku AI 3.2.0"
   git tag v3.2.0
   git push origin main --tags
   ```

GitHub Actions then:

1. Checks that the tag matches `APP_VERSION`.
2. Installs the dependencies and runs the smoke test.
3. Builds the ZIP and SHA-256 file.
4. Publishes the release with your changelog section.

Every installed copy then shows **"Kanakku AI 3.2.0 is available"** within 12 hours, or straight away when the user presses **Check for updates**.

A tag with a hyphen (for example `v3.2.0-beta.1`) becomes a pre-release. Only installs on the **Beta** channel (Settings → Updates) are offered pre-releases.

## Public or private repository?

The app downloads updates from this repository's **Releases**.

- **Public repository (recommended):** updates work everywhere with no setup. Anyone can see the code.
- **Private repository:** GitHub refuses anonymous downloads, so each install needs its own read-only access token (Settings → Updates → Access token). To create one: GitHub → Settings → Developer settings → Fine-grained token → this repository only → *Contents: Read-only*.
  - The token is stored encrypted on that computer.
  - Never put a token in the code or the ZIP: anyone who has the ZIP could read it and get into the repository.
- **Private code, public updates:** keep this repository private and publish releases from a second, **public** repository that holds only release ZIPs. Point `app/update.json` (or Settings → Updates) at that public repository. Users then update without tokens, and your source stays private.

---
© Marian Anbu Studio. All rights reserved. Developed & Powered by Marian Anbu Juwan.
