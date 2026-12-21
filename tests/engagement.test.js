import test from 'node:test';
import assert from 'node:assert/strict';
import { periodStarts, brokerMessage, publicEngagement } from '../api/_engagement.js';
const id='123e4567-e89b-42d3-a456-426614174000';
const visitor='123e4567-e89b-42d3-a456-426614174001';
function response() {
  return {statusCode:0, data:null, setHeader(){}, status(n){this.statusCode=n;return this;},json(d){this.data=d;return this;}};
}
test('periods use São Paulo dates and Monday weeks',()=>{
  const p=periodStarts(new Date('2026-12-21T02:00:00Z'));
  assert.equal(p.today.toISOString(),'2026-12-20T03:00:00.000Z');
  assert.equal(p.week.toISOString(),'2026-12-14T03:00:00.000Z');
  assert.equal(p.month.toISOString(),'2026-12-01T03:00:00.000Z');
});
test('public counters and broker messages use recorded counts and allow zero external visits',async()=>{
  const original=globalThis.fetch;
  process.env.SUPABASE_URL='https://example.test';process.env.SUPABASE_SERVICE_ROLE_KEY='test';
  let saved;
  globalThis.fetch=async(url,opts={})=>{
    if(opts.method==='HEAD')return new Response(null,{status:200,headers:{'content-range':'0-0/37'}});
    if(opts.method==='POST'){saved=JSON.parse(opts.body);return new Response(null,{status:201});}
    if(url.includes('mare_imoveis?'))return Response.json([{titulo:'Casa'}]);
    return Response.json([{visitor_id:visitor,event_type:'like_click'},{visitor_id:visitor,event_type:'pageview'}]);
  };
  try{
    let res=response();await publicEngagement({method:'GET',query:{imovel_id:id}},res,'public-stats');
    assert.equal(res.data.total,37);assert.equal(res.data.hour,37);
    res=response();await brokerMessage({body:{mode:'send',imovel_id:id,visitor_ids:[visitor],external_count:0}},res,{base:'https://example.test',secret:'test'});
    assert.equal(res.statusCode,200);assert.equal(saved.length,1);
    assert.match(JSON.parse(saved[0].detalhe).body,/curtiu/);
    assert.equal(JSON.parse(saved[0].detalhe).external_count,0);
    res=response();await brokerMessage({body:{mode:'send',imovel_id:id,visitor_ids:[visitor],external_count:-1}},res,{base:'https://example.test',secret:'test'});
    assert.equal(res.statusCode,400);
  }finally{globalThis.fetch=original;}
});
