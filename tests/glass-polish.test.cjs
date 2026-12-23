'use strict';
/* 10.1.80: Glass polish. Guards the fixes that are easy to undo by accident. */
const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs');
const css=fs.readFileSync('assets/graphite/polish.css','utf8'),js=fs.readFileSync('assets/graphite/matchday.js','utf8');
test('quick actions sit beside the dock, in the browser and when installed',()=>{
 assert.match(css,/html\.md \.bottomnav:not\(:last-child\)\{right:78px\}/);
 assert.match(css,/html\.sf-standalone\.md \.bottomnav\{right:78px\}/);
 assert.match(css,/html\.sf-standalone\.md \.md-fab\{bottom:calc\(42px \+ var\(--sf-dock-safe-bottom,0px\)\)\}/);
});
test('polish is limited to the Glass look and loads last',()=>{
 const body=css.replace(/\/\*[\s\S]*?\*\//g,'').replace(/\((?:[^()]|\([^()]*\))*\)/g,'()');
 for(const m of body.matchAll(/([^{}]+)\{/g))for(const s of m[1].split(/,(?![^()]*\))/)){const t=s.trim();if(!t||t.startsWith('@')||t==='.yard-ticks')continue;assert.match(t,/^html[^ ]*\.md/,t)}
 assert.ok(fs.readFileSync('tools/build-site.py','utf8').includes("'analytics.css','polish.css'"));
});
test('sentence-case labels leave team names and abbreviations alone',()=>{
 const src=js.slice(js.indexOf('const MD_LABELS='),js.indexOf('function mdSentence'));
 const f=new Function(src+';return t=>t.replace(MD_LABEL_RE,m=>MD_LABELS[m])')();
 assert.equal(f('YOUR TEAM · Week 4'),'Your team · Week 4');assert.equal(f('WEEK 3 · STATEMENT WIN'),'Week 3 · Statement win');
 assert.equal(f('EVERY LEAGUE. EVERY EDITION.'),'Every league. Every edition.');assert.equal(f('UCLA at BYU · FINAL'),'UCLA at BYU · Final');assert.equal(f('PCT'),'PCT');
});
test('a folded Home card keeps the champion crown in the stage',()=>{assert.ok(js.includes('md-hero-crown')&&js.includes('model.defendingTeamId'))});
