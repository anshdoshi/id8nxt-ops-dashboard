import { readFileSync } from 'node:fs';
export function cleanRows(raw){
  const issues=[]; const seen=new Map(); const rows=[];
  for(const r of raw){
    const service=String(r.service??'').trim().toLowerCase();
    if(service!==r.service) issues.push({type:'service_name_normalised',date:r.date,detail:`"${r.service}" -> "${service}"`});
    const row={...r,service};
    const key=`${row.date}|${service}`;
    if(seen.has(key)){
      const prev=seen.get(key);
      const exact=['requests','errors','p95_ms','cost_usd'].every(k=>prev[k]===row[k]);
      issues.push({type:exact?'exact_duplicate_dropped':'conflicting_duplicate_quarantined',date:row.date,detail:`${service} ${row.date}: kept first row, dropped ${exact?'identical':'conflicting'} second row (requests=${row.requests})`});
      continue;
    }
    seen.set(key,row);
    if(row.p95_ms==null||!(row.p95_ms>0)){issues.push({type:'missing_p95',date:row.date,detail:`${service} ${row.date}: p95 missing, excluded from latency averages`}); row.p95_ms=null;}
    if(!(row.cost_usd>=0)){issues.push({type:'negative_cost',date:row.date,detail:`${service} ${row.date}: cost ${row.cost_usd} excluded from cost totals`}); row.cost_usd=null;}
    rows.push(row);
  }
  const dates=[...new Set(rows.map(r=>r.date))].sort();
  const services=[...new Set(rows.map(r=>r.service))].sort();
  for(const d of dates) for(const s of services)
    if(!seen.has(`${d}|${s}`)) issues.push({type:'missing_day',date:d,detail:`${s} has no row on ${d}`});
  return {rows,issues,dates,services};
}
export function loadData(path=new URL('../data/service-usage.json',import.meta.url)){
  return cleanRows(JSON.parse(readFileSync(path,'utf8')));
}
const sum=(rs,k)=>rs.reduce((a,r)=>a+(r[k]??0),0);
export function summarise(rows){
  const dates=[...new Set(rows.map(r=>r.date))].sort();
  const last7=new Set(dates.slice(-7)), prior=new Set(dates.slice(-14,-7));
  const byService=[...new Set(rows.map(r=>r.service))].sort().map(service=>{
    const rs=rows.filter(r=>r.service===service);
    const req=sum(rs,'requests'), err=sum(rs,'errors'), cost=sum(rs,'cost_usd');
    const p95s=rs.filter(r=>r.p95_ms!=null);
    const rate=set=>{const x=rs.filter(r=>set.has(r.date));const q=sum(x,'requests');return q?100*sum(x,'errors')/q:null;};
    const p95set=set=>{const x=rs.filter(r=>set.has(r.date)&&r.p95_ms!=null);return x.length?sum(x,'p95_ms')/x.length:null;};
    const e7=rate(last7), ePrior=rate(prior), p7=p95set(last7), pPrior=p95set(prior);
    return {service,region:rs[0]?.region,requests:req,errors:err,errorRatePct:req?100*err/req:0,
      avgP95Ms:p95s.length?sum(p95s,'p95_ms')/p95s.length:null,costUsd:cost,
      costPer1kRequests:req?1000*cost/req:0,errorRateLast7Pct:e7,errorRatePrior7Pct:ePrior,
      errorRateDeltaPp:(e7!=null&&ePrior!=null)?e7-ePrior:null,avgP95Last7Ms:p7,avgP95Prior7Ms:pPrior,
      daily:rs.map(r=>({date:r.date,requests:r.requests,errors:r.errors,errorRatePct:r.requests?100*r.errors/r.requests:0,p95_ms:r.p95_ms,cost_usd:r.cost_usd}))};
  });
  const attention=[...byService].sort((a,b)=>(b.errorRateDeltaPp??-99)-(a.errorRateDeltaPp??-99))[0];
  const worst=[...byService].sort((a,b)=>b.errorRateLast7Pct-a.errorRateLast7Pct)[0];
  const priciest=[...byService].sort((a,b)=>b.costPer1kRequests-a.costPer1kRequests)[0];
  return {range:{from:dates[0],to:dates.at(-1),days:dates.length},byService,
    headline:{needsAttention:attention,highestErrorRateLast7:worst,highestCostPer1k:priciest,
      totalCostUsd:sum(rows,'cost_usd'),totalRequests:sum(rows,'requests'),totalErrors:sum(rows,'errors')}};
}
