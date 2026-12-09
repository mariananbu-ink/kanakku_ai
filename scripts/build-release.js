#!/usr/bin/env node
'use strict';
/**
 * Builds the release ZIP that users download and that the in-app updater installs.
 *   node scripts/build-release.js [--repo owner/name] [--out dist]
 * Output: dist/Kanakku-AI-v<version>.zip, dist/Kanakku-AI-v<version>.zip.sha256, dist/RELEASE_NOTES.md
 * The ZIP holds one folder "Kanakku-AI/" with the launchers, Control Panel and the app/ folder
 * (including node_modules). It never includes data, uploads, logs, config or a downloaded Node.js.
 * Developed & Powered by Marian Anbu Juwan
 */
const fs = require('node:fs');
const path = require('node:path');
const crypto = require('node:crypto');

const REPO_ROOT = path.resolve(__dirname, '..');
const APP = path.join(REPO_ROOT, 'app');
const arg = (k, d) => { const i = process.argv.indexOf(k); return i > 0 ? process.argv[i + 1] : d; };
const OUT = path.resolve(REPO_ROOT, arg('--out', 'dist'));
const repo = arg('--repo', process.env.GITHUB_REPOSITORY || '');
const Z = require(path.join(APP, 'lib', 'zip.js'));

const version = /APP_VERSION = '([^']+)'/.exec(fs.readFileSync(path.join(APP, 'lib', 'config.js'), 'utf8'))[1];
if (!fs.existsSync(path.join(APP, 'node_modules', 'pdfkit'))) { console.error('app/node_modules is missing — run "npm ci --omit=dev" in app/ first.'); process.exit(1); }

const SKIP_APP = [/^data\/./, /^uploads\/./, /^storage\/./, /^config\.(json|php)$/, /^desktop\/node(\/|$)/, /^desktop\.flag$/, /(^|\/)\.DS_Store$/, /(^|\/)Thumbs\.db$/, /\.log$/, /^node_modules\/\.package-lock\.json$/];
const EXEC = /\.(sh|command)$/;
const entries = [];
const top = 'Kanakku-AI/';
entries.push({ name: top });

function walk(dir, rel) {
  for (const f of fs.readdirSync(dir, { withFileTypes: true }).sort((a, b) => a.name.localeCompare(b.name))) {
    const r = rel ? rel + '/' + f.name : f.name;
    if (SKIP_APP.some((re) => re.test(r))) continue;
    const full = path.join(dir, f.name);
    if (f.isDirectory()) { entries.push({ name: top + 'app/' + r + '/' }); walk(full, r); }
    else if (f.isFile()) entries.push({ name: top + 'app/' + r, data: fs.readFileSync(full), mode: EXEC.test(f.name) ? 0o100755 : 0o100644 });
  }
}
entries.push({ name: top + 'app/' });
for (const d of ['data', 'uploads', 'storage']) entries.push({ name: top + 'app/' + d + '/' });
walk(APP, '');
// the update source travels with the build, so installs know where to look for updates
const manifest = JSON.parse(fs.readFileSync(path.join(APP, 'update.json'), 'utf8'));
if (repo) manifest.repo = repo;
manifest.built = new Date().toISOString();
manifest.version = version;
const mi = entries.findIndex((e) => e.name === top + 'app/update.json');
entries[mi] = { name: top + 'app/update.json', data: JSON.stringify(manifest, null, 2) };
// launchers, Control Panel and READ ME next to the app folder
for (const f of fs.readdirSync(REPO_ROOT)) {
  if (/^(Kanakku AI|Restart Kanakku AI|Stop Kanakku AI|READ ME FIRST)/.test(f) && fs.statSync(path.join(REPO_ROOT, f)).isFile()) {
    entries.push({ name: top + f, data: fs.readFileSync(path.join(REPO_ROOT, f)), mode: EXEC.test(f) ? 0o100755 : 0o100644 });
  }
}
fs.mkdirSync(OUT, { recursive: true });
const name = 'Kanakku-AI-v' + version + '.zip';
const buf = Z.create(entries);
fs.writeFileSync(path.join(OUT, name), buf);
const sha = crypto.createHash('sha256').update(buf).digest('hex');
fs.writeFileSync(path.join(OUT, name + '.sha256'), sha + '  ' + name + '\n');
// release notes = this version's section of CHANGELOG.md
const cl = fs.readFileSync(path.join(APP, 'CHANGELOG.md'), 'utf8');
const m = new RegExp('^## ' + version.replace(/\./g, '\\.') + '\\b.*$([\\s\\S]*?)(?=^## |$(?![\\s\\S]))', 'm').exec(cl);
fs.writeFileSync(path.join(OUT, 'RELEASE_NOTES.md'), (m ? m[1].trim() : 'Kanakku AI ' + version) + '\n\n---\nDeveloped & Powered by Marian Anbu Juwan\n');
console.log('Built ' + path.relative(REPO_ROOT, path.join(OUT, name)) + ' (' + (buf.length / 1048576).toFixed(1) + ' MB, ' + entries.length + ' entries)');
console.log('sha256 ' + sha);
console.log('update source: ' + (manifest.repo || '(not set — pass --repo owner/name)'));
if (process.env.GITHUB_OUTPUT) fs.appendFileSync(process.env.GITHUB_OUTPUT, 'version=' + version + '\nzip=' + name + '\n');
