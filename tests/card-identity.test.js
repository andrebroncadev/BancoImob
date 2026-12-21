import test from 'node:test';
import assert from 'node:assert/strict';
import { cardIdentityHtml } from '../src/card-identity.js';

test('mostra apelido interno e proprietário em campos identificados',()=>{
  const html=cardIdentityHtml({apelido_privado:'Casa Azul',proprietario:'Maria Silva'});
  assert.match(html,/Apelido interno<\/dt><dd>Casa Azul/);
  assert.match(html,/Proprietário<\/dt><dd>Maria Silva/);
});
test('indica campos ausentes e escapa valores',()=>{
  const html=cardIdentityHtml({apelido_privado:'<Casa & Mar>',proprietario:null});
  assert.match(html,/&lt;Casa &amp; Mar&gt;/);
  assert.match(html,/Não informado/);
});
