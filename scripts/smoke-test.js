#!/usr/bin/env node
'use strict';
/**
 * Smoke test: copies app/ to a temp folder, installs a fresh offline company with demo data,
 * signs in, opens every page, saves an invoice, previews one, runs the auditor pack and checks
 * the books balance. Exit code 1 on any failure. Leaves the repository untouched.
 *   node scripts/smoke-test.js
 * Developed & Powered by Marian Anbu Juwan
 */
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { spawn } = require('node:child_process');

const APP = path.resolve(__dirname, '..', 'app');
const TMP = fs.mkdtempSync(path.join(os.tmpdir(), 'kanakku-smoke-'));
const PORT = 18000 + Math.floor(Math.random() * 1000);
const BASE = 'http://127.0.0.1:' + PORT + '/';
const SKIP = /^(data|uploads|storage)\/.|^config\.(json|php)$|^desktop\/node(\/|$)/;
let cookie = '';
let fails = 0;

function copy(src, dst, rel = '') {
  fs.mkdirSync(dst, { recursive: true });
  for (const f of fs.readdirSync(src, { withFileTypes: true })) {
    const r = rel ? rel + '/' + f.name : f.name;
    if (SKIP.test(r)) continue;
    if (f.isDirectory()) copy(path.join(src, f.name), path.join(dst, f.name), r);
    else if (f.isFile()) fs.copyFileSync(path.join(src, f.name), path.join(dst, f.name));
  }
}
async function req(p, opt = {}) {
  const r = await fetch(BASE + p, Object.assign({}, opt, { redirect: 'manual', headers: Object.assign({ Cookie: cookie }, opt.headers || {}) }));
  const sc = r.headers.get('set-cookie');
  if (sc) cookie = sc.split(';')[0];
  return r;
}
const ok = (cond, msg) => { if (cond) console.log('  ✓ ' + msg); else { console.log('  ✗ ' + msg); fails++; } };
const csrfOf = (html) => (/name="_csrf" value="([^"]+)"/.exec(html) || [])[1] || (/csrf:'([^']+)'/.exec(html) || [])[1];

(async () => {
  copy(APP, TMP);
  for (const d of ['data', 'uploads', 'storage']) fs.mkdirSync(path.join(TMP, d), { recursive: true });
  const srv = spawn(process.execPath, ['--disable-warning=ExperimentalWarning', 'server.js'], { cwd: TMP, env: Object.assign({}, process.env, { PORT: String(PORT), KANAKKU_HOST: '127.0.0.1', KANAKKU_DESKTOP: '1' }), stdio: ['ignore', 'pipe', 'pipe'] });
  let log = '';
  srv.stdout.on('data', (d) => { log += d; });
  srv.stderr.on('data', (d) => { log += d; });
  try {
    for (let i = 0; i < 50; i++) { try { if ((await fetch(BASE + 'offline.html')).ok) break; } catch (e) { /* starting */ } await new Promise((r) => setTimeout(r, 200)); }
    console.log('Kanakku AI smoke test — ' + TMP);
    const ins = await (await req('install/', { method: 'POST', headers: { 'Content-Type': 'application/x-www-form-urlencoded' }, body: new URLSearchParams({ driver: 'sqlite', company: 'Smoke Test Traders', state: '29', city: 'Bengaluru', admin_name: 'Admin', admin_email: 'admin@example.com', admin_pass: 'Secret123', demo: '1' }) })).text();
    ok(/all set/i.test(ins), 'installer with demo data');
    let h = await (await req('index.php?r=login')).text();
    const r = await req('index.php?r=login', { method: 'POST', headers: { 'Content-Type': 'application/x-www-form-urlencoded' }, body: new URLSearchParams({ _csrf: csrfOf(h), email: 'admin@example.com', password: 'Secret123' }) });
    ok(r.status === 302 && /dashboard/.test(r.headers.get('location') || ''), 'sign in');
    const pages = ['dashboard', 'documents', 'documents&type=purchase', 'documents&type=quotation', 'document_view&id=1', 'document_edit&type=invoice', 'document_edit&id=1', 'print&id=1', 'parties', 'party_view&id=1', 'products', 'product_view&id=1', 'product_edit&id=1', 'payments', 'payments&dir=out', 'expenses', 'reports', 'reports&tab=sales', 'reports&tab=stock', 'gst', 'gst&tab=gstr3b', 'messages', 'ai', 'recurring', 'settings', 'settings&tab=invoice', 'settings&tab=messaging', 'settings&tab=backup', 'settings&tab=desktop', 'users', 'audit', 'trash', 'import', 'pos', 'accounts', 'ledger', 'vouchers', 'books', 'books&tab=bs', 'books&tab=tb', 'banking', 'godowns', 'manufacturing', 'batches', 'labels', 'cost_centres', 'auditor', 'auditor&tab=verify', 'auditor&tab=export', 'edit_log', 'updates',
      'einvoice', 'einvoice&tab=settings', 'einvoice&tab=log', 'approvals', 'approvals&tab=rules', 'loyalty', 'loyalty&tab=members', 'loyalty&tab=cards', 'service', 'service&tab=amc', 'service&tab=warranty', 'crm', 'crm&tab=list', 'crm&tab=followups', 'crm&tab=report',
      'tds', 'tds&tab=returns', 'tds&tab=sections', 'bank_feed', 'bank_feed&tab=import', 'bank_feed&tab=aa', 'wa_orders', 'wa_orders&tab=simulator', 'wa_orders&tab=reminders', 'wa_orders&tab=setup', 'reorder', 'reorder&show=all', 'bill_inbox', 'branches', 'branches&tab=setup', 'm', 'm&tab=dues', 'm&tab=stock'];
    let bad = 0;
    for (const p of pages) {
      const x = await req('index.php?r=' + p);
      const t = await x.text();
      if (x.status !== 200 || /Something went wrong|class="alert alert-error" style="margin:20px"/.test(t)) { bad++; console.log('    ! ' + p + ' → ' + x.status); }
    }
    ok(!bad, pages.length + ' pages open');
    for (const p of ['pdf&id=1', 'receipt&id=1', 'tally', 'gstjson&id=1&kind=einv', 'documents&export=csv']) { const x = await req('index.php?r=' + p); await x.arrayBuffer(); if (x.status !== 200) { bad++; console.log('    ! ' + p + ' → ' + x.status); } }
    ok(!bad, 'PDF, receipt, Tally XML, e-Invoice JSON and CSV downloads');
    h = await (await req('index.php?r=document_edit&type=invoice')).text();
    const form = () => { const f = new FormData(); f.append('_csrf', csrfOf(h)); f.append('doc_date', new Date().toISOString().slice(0, 10)); f.append('party_id', '1'); f.append('place_of_supply', '29'); f.append('round_off', '1'); f.append('items_json', JSON.stringify([{ product_id: 1, name: 'Item', hsn: '2523', qty: 2, unit: 'NOS', rate: 100, gst_rate: 18 }])); f.append('work_details', 'Smoke test'); return f; };
    const pf = form(); pf.append('preview', '1');
    const pv = await (await req('index.php?r=document_edit&type=invoice', { method: 'POST', body: pf, headers: { 'X-Requested-With': 'XMLHttpRequest' } })).json();
    ok(pv.ok && /PREVIEW/.test(pv.html) && /Smoke test/.test(pv.html), 'document preview');
    const sv = await req('index.php?r=document_edit&type=invoice', { method: 'POST', body: form() });
    ok(sv.status === 302 && /document_view/.test(sv.headers.get('location') || ''), 'save invoice');
    const tb = await (await req('index.php?r=books&tab=tb')).text();
    ok(/Period debits equal credits/.test(tb), 'trial balance balances');
    const zip = await req('index.php?r=auditor&tab=export&download=1');
    const zb = Buffer.from(await zip.arrayBuffer());
    ok(zip.status === 200 && zb.slice(0, 2).toString() === 'PK', 'auditor data pack (' + Math.round(zb.length / 1024) + ' KB)');
    const el = await (await req('index.php?r=edit_log')).text();
    ok(/Created/.test(el), 'edit log records changes');
    h = await (await req('index.php?r=wa_orders&tab=simulator')).text();
    const sim = async (t) => { const f = new FormData(); f.append('_csrf', csrfOf(h)); f.append('act', 'simulate'); f.append('text', t); f.append('phone', '919800000001'); return (await (await req('index.php?r=wa_orders', { method: 'POST', body: f, headers: { 'X-Requested-With': 'XMLHttpRequest' } })).json()).reply || ''; };
    ok(/price list/i.test(await sim('1')) && /Added/.test(await sim('2 cement')) && /placed/.test(await sim('yes')), 'WhatsApp ordering assistant');
    const csv = 'Date,Narration,Withdrawal,Deposit\n' + new Date().toISOString().slice(0, 10) + ',UPI-TEST-test@okhdfc-123456789012,,100.00\n';
    const bf = new FormData(); bf.append('_csrf', csrfOf(h)); bf.append('act', 'import'); bf.append('stmt[]', new Blob([csv]), 'st.csv');
    const br = await req('index.php?r=bank_feed', { method: 'POST', body: bf });
    ok(br.status === 302 && /1 lines added/.test(await (await req('index.php?r=bank_feed')).text()), 'bank statement import');
    const fc = await (await req('index.php?r=reorder&show=all')).text();
    ok(/Reorder Planner/.test(fc) && /badge/.test(fc), 'reorder forecast');
  } catch (e) {
    console.log('  ✗ ' + (e.stack || e.message)); fails++;
  } finally {
    srv.kill();
    if (fails) console.log('\nServer log:\n' + log.slice(-3000));
    try { fs.rmSync(TMP, { recursive: true, force: true }); } catch (e) { /* ignore */ }
  }
  console.log(fails ? '\nFAILED: ' + fails : '\nAll smoke tests passed.');
  process.exit(fails ? 1 : 0);
})();
