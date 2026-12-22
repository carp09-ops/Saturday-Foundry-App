'use strict';
/* Career leaders (Legacy) spanned the full width with WINS and LOSSES at
   opposite ends of a three-column table — Corey: "too spaced out". The table
   gets a fixed layout that clusters the stat columns and slightly tighter rows. */
const test=require('node:test'),assert=require('node:assert'),fs=require('node:fs');
test('career leaders live in the all-time tiers: coach link, wins and losses together',()=>{
  const legacy=fs.readFileSync('assets/graphite/legacy.js','utf8'),tiers=legacy.slice(legacy.indexOf('function tiersHTML('),legacy.indexOf('function lastTrophySeason('));
  assert.ok(tiers.includes("openCoach('${uid(c.person_id)}')"),'each coach opens their page');
  assert.ok(tiers.includes('<b>${w}–${l}</b><small>Record</small>'),'wins and losses are shown');
  assert.ok(!legacy.includes('leaders-table'),'the duplicate table is gone');
});
