import test from 'node:test';
import assert from 'node:assert/strict';
import { isJuquehyRegion } from '../api/_listing-location.js';

test('referências de Juquehy só valem para a região cadastrada',()=>{
  assert.equal(isJuquehyRegion('Juquehy','São Sebastião'),true);
  assert.equal(isJuquehyRegion('Praia de Juqueí','São Sebastião - SP'),true);
  assert.equal(isJuquehyRegion('Sertãozinho','São Sebastião'),false);
  assert.equal(isJuquehyRegion('Sertão do Juquehy','São Sebastião'),false);
  assert.equal(isJuquehyRegion('Juquehy','Sertãozinho'),false);
  assert.equal(isJuquehyRegion('Juquehy',''),false);
});
