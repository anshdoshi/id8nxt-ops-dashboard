import { createServer } from 'node:http';
import { readFileSync } from 'node:fs';
import { loadData, summarise } from './data.js';
const {rows,issues,services}=loadData();
const page=readFileSync(new URL('../public/index.html',import.meta.url),'utf8');
const json=(res,obj)=>{res.writeHead(200,{'content-type':'application/json'});res.end(JSON.stringify(obj));};
createServer((req,res)=>{
  const url=new URL(req.url,'http://localhost');
  if(url.pathname==='/'){res.writeHead(200,{'content-type':'text/html'});return res.end(page);}
  if(url.pathname==='/api/services') return json(res,{services});
  if(url.pathname==='/api/quality') return json(res,{issues});
  if(url.pathname==='/api/summary'){
    const s=url.searchParams.get('service');
    const filtered=s?rows.filter(r=>r.service===s):rows;
    if(s&&!filtered.length){res.writeHead(404,{'content-type':'application/json'});return res.end(JSON.stringify({error:'unknown service'}));}
    return json(res,{...summarise(filtered),issues});
  }
  res.writeHead(404);res.end('not found');
}).listen(process.env.PORT||3000,()=>console.log(`Ops dashboard: http://localhost:${process.env.PORT||3000}`));
