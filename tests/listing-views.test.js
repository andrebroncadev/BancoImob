import test from 'node:test';
import assert from 'node:assert/strict';
import { listingViewPeriods, listingViews } from '../api/_engagement.js';

const id='123e4567-e89b-42d3-a456-426614174000';
const response=()=>({code:0,body:null,setHeader(){},status(n){this.code=n;return this;},json(data){this.body=data;return this;}});
test('períodos seguem o calendário de São Paulo',()=>{
  const p=listingViewPeriods(new Date('2026-12-21T02:00:00Z'));
  assert.equal(p.today.toISOString(),'2026-12-20T03:00:00.000Z');
  assert.equal(p.week.toISOString(),'2026-12-14T03:00:00.000Z');
  assert.equal(p.month.toISOString(),'2026-12-01T03:00:00.000Z');
});
test('consulta total e períodos a partir de acessos registrados',async()=>{
  const originalFetch=globalThis.fetch;
  const oldUrl=process.env.SUPABASE_URL, oldKey=process.env.SUPABASE_SERVICE_ROLE_KEY;
  process.env.SUPABASE_URL='https://example.test';process.env.SUPABASE_SERVICE_ROLE_KEY='test';
  const queries=[];
  globalThis.fetch=async(url,options)=>{
    queries.push(new URL(url).searchParams);
    assert.equal(options.method,'HEAD');
    return new Response(null,{status:200,headers:{'content-range':'0-0/37'}});
  };
  try{
    let res=response();await listingViews({method:'GET',query:{imovel_id:id}},res);
    assert.deepEqual(res.body,{total:37});assert.equal(queries.length,1);
    res=response();await listingViews({method:'GET',query:{imovel_id:id,detail:'1'}},res);
    assert.deepEqual(res.body,{total:37,today:37,week:37,month:37});
    assert.equal(queries.length,5);
    assert.ok(queries.every(q=>q.get('event_type')==='eq.pageview'));
    res=response();await listingViews({method:'GET',query:{imovel_id:'invalid'}},res);
    assert.equal(res.code,400);
    globalThis.fetch=async()=>new Response(null,{status:503});
    res=response();await listingViews({method:'GET',query:{imovel_id:id}},res);
    assert.equal(res.code,503);
  }finally{
    globalThis.fetch=originalFetch;
    if(oldUrl===undefined)delete process.env.SUPABASE_URL;else process.env.SUPABASE_URL=oldUrl;
    if(oldKey===undefined)delete process.env.SUPABASE_SERVICE_ROLE_KEY;else process.env.SUPABASE_SERVICE_ROLE_KEY=oldKey;
  }
});
