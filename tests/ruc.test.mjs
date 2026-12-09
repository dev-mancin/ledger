import { test } from 'node:test';
import assert from 'node:assert/strict';
import { validarRuc } from '../web/js/engine/ruc.js';

test('RUC de empresa válido (el de SUNAT) se reconoce como persona jurídica', () => {
  const r = validarRuc('20131312955');
  assert.equal(r.ok, true);
  assert.equal(r.tipo, 'juridica');
  assert.equal(r.ultimoDigito, 5);
});

test('RUC de persona natural con negocio (prefijo 10) válido', () => {
  const r = validarRuc('10123456781');
  assert.equal(r.ok, true);
  assert.equal(r.tipo, 'natural');
  assert.equal(r.ultimoDigito, 1);
});

test('dígito verificador equivocado se rechaza', () => {
  const r = validarRuc('20131312954');
  assert.equal(r.ok, false);
  assert.match(r.motivo, /verificador/);
});

test('longitud, caracteres y prefijo inválidos tienen mensaje propio', () => {
  assert.match(validarRuc('2013131295').motivo, /Faltan 1/);
  assert.match(validarRuc('201313129555').motivo, /exactamente 11/);
  assert.match(validarRuc('2013131295a').motivo, /solo lleva números/);
  assert.match(validarRuc('30131312955').motivo, /dos primeros dígitos/);
});

test('vacío no es un error, solo pide el dato', () => {
  const r = validarRuc('   ');
  assert.equal(r.ok, false);
  assert.equal(r.vacio, true);
});

test('el resto de prefijos válidos se marca como otro tipo', () => {
  // 15 + 8 dígitos + verificador calculado a mano: base 1512345678
  // 1*5+5*4+1*3+2*2+3*7+4*6+5*5+6*4+7*3+8*2 = 5+20+3+4+21+24+25+24+21+16 = 163 → 11-(163%11=9)=2
  const r = validarRuc('15123456782');
  assert.equal(r.ok, true);
  assert.equal(r.tipo, 'otro');
});
