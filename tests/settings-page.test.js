import test from 'node:test';
import assert from 'node:assert/strict';
import {settingsHub,appearanceControls,navigationControls,navPositions} from '../src/settings-page.js';

test('configurações agrupam as telas pessoais e administrativas',()=>{
 const html=settingsHub({ownerAllowed:true,analyticsAllowed:true,admin:true});
 for(const title of ['Geral','Conta e segurança','Navegação e interface','Gestão administrativa'])assert.ok(html.includes(title));
 for(const id of ['perfil','aparencia','acessibilidade','navegacao','conta','ferramentas'])assert.ok(html.includes('data-settings-section="'+id+'"'));
 for(const id of ['manual','proprietarios','acessos','equipe'])assert.ok(html.includes('data-settings-page="'+id+'"'));
});
test('controles exibem a preferência selecionada',()=>{
 assert.match(appearanceControls('system'),/value="system" checked/);
 assert.match(navigationControls('top-right'),/value="top-right" checked/);
 assert.equal(new Set(navPositions.map(([id])=>id)).size,navPositions.length);
});
