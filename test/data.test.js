import test from 'node:test'; import assert from 'node:assert/strict';
import { cleanRows, loadData, summarise } from '../src/data.js';
test('exact duplicate dropped, conflicting duplicate quarantined',()=>{
 const base={date:'2026-10-01',service:'a',region:'x',requests:100,errors:1,p95_ms:10,cost_usd:1};
 const {rows,issues}=cleanRows([base,{...base},{...base,requests:999}]);
 assert.equal(rows.length,1); assert.equal(rows[0].requests,100);
 assert.ok(issues.some(i=>i.type==='exact_duplicate_dropped'));
 assert.ok(issues.some(i=>i.type==='conflicting_duplicate_quarantined'));
});
test('null p95 and negative cost excluded, not treated as zero',()=>{
 const {rows}=cleanRows([{date:'2026-10-01',service:'a',region:'x',requests:100,errors:1,p95_ms:null,cost_usd:-5}]);
 assert.equal(rows[0].p95_ms,null); assert.equal(rows[0].cost_usd,null);
 assert.equal(summarise(rows).byService[0].avgP95Ms,null);
});
test('real dataset: search is the worsening service',()=>{
 const {rows,issues}=loadData(); const s=summarise(rows);
 assert.equal(s.headline.needsAttention.service,'search');
 assert.ok(s.headline.needsAttention.errorRateDeltaPp>1);
 assert.ok(issues.length>=5);
});
