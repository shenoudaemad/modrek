// Takes a full, read-only copy of the live D1 database through the admin export route: the schema, then
// every table a page at a time. Nothing here writes to the database — the endpoint it calls is a SELECT
// and a page is capped at 500 rows.
//
//   node bench/d1-backup.mjs --page-key <key> [--out /workspace/modrek-backup-YYYY-MM-DD/d1-export]
//
// The page key comes from POST /admin/page-key with an admin session and lasts ten minutes.
import { mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

const args = process.argv.slice(2);
const arg = (name, def) => {
  const i = args.indexOf('--' + name);
  return i >= 0 && args[i + 1] ? args[i + 1] : def;
};
const EP = arg('endpoint', 'https://modrek-ai.shenoudaemadofficialpage.workers.dev');
const KEY = arg('page-key', process.env.MODREK_PAGE_KEY || '');
const OUT = arg('out', '/workspace/modrek-backup-2026-12-30/d1-export');
const PAGE = Math.min(Number(arg('limit', 500)) || 500, 500);
if (!KEY) {
  console.error('need --page-key (POST /admin/page-key with an admin session)');
  process.exit(2);
}

const get = async (qs) => {
  const r = await fetch(EP + '/admin/export' + qs, { headers: { 'X-Modrek-Page-Key': KEY }, cache: 'no-store' });
  const j = await r.json().catch(() => null);
  if (!r.ok || !j) throw new Error('export failed ' + r.status + ' ' + JSON.stringify(j).slice(0, 160));
  return j;
};

mkdirSync(OUT, { recursive: true });

const meta = await get('');
// Cloudflare keeps its own internal table next to the user's data; it is not part of this database and
// the export route refuses it, so it is named here rather than reported as a failure.
const INTERNAL = (t) => /^_cf_/i.test(t);
const tables = (meta.tables || []).filter((t) => !INTERNAL(t));
const skipped = (meta.tables || []).filter(INTERNAL);
console.log(`schema: ${tables.length} tables, ${(meta.schema || []).length} objects`);

// The schema exactly as SQLite holds it, so a restore does not depend on this script.
const schemaSql = (meta.schema || [])
  .map((m) => (m.sql ? m.sql.trim() + ';' : ''))
  .filter(Boolean)
  .join('\n\n');
writeFileSync(join(OUT, 'schema.sql'), schemaSql + '\n');

const report = { takenAt: new Date().toISOString(), endpoint: EP, pageSize: PAGE, tables: [], skippedInternal: skipped, totalRows: 0, failures: [] };

for (const t of tables) {
  let offset = 0;
  let rows = 0;
  const lines = [];
  let count = null;
  for (;;) {
    let page;
    try {
      page = await get(`?table=${encodeURIComponent(t)}&limit=${PAGE}&cursor=${offset}`);
    } catch (e) {
      report.failures.push({ table: t, at: offset, error: String(e.message || e).slice(0, 200) });
      console.log(`  FAIL ${t} at ${offset}: ${e.message}`);
      break;
    }
    if (count === null && page.count != null) count = page.count;
    const got = page.rows || [];
    for (const r of got) lines.push(JSON.stringify(r));
    rows += got.length;
    offset += got.length;
    if (!got.length || got.length < PAGE || page.next == null) break;
    if (offset > 500000) { report.failures.push({ table: t, at: offset, error: 'page cap reached' }); break; }
  }
  writeFileSync(join(OUT, `${t}.jsonl`), lines.join('\n') + (lines.length ? '\n' : ''));
  const entry = { table: t, rows, count, bytes: lines.reduce((a, l) => a + l.length + 1, 0) };
  report.tables.push(entry);
  report.totalRows += rows;
  const mismatch = count != null && count !== rows ? ` (count says ${count})` : '';
  console.log(`  ${t.padEnd(24)} ${String(rows).padStart(6)} rows${mismatch}`);
}

writeFileSync(join(OUT, 'report.json'), JSON.stringify(report, null, 2));
console.log(`\n${report.totalRows} rows across ${report.tables.length} tables → ${OUT}`);
if (report.failures.length) {
  console.log('failures:', JSON.stringify(report.failures, null, 2));
  process.exit(1);
}
