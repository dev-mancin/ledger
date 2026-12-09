import { test } from 'node:test';
import assert from 'node:assert/strict';
import { fotoValida } from '../web/js/foto.js';

test('acepta un data URL de imagen pequeño', () => {
  assert.equal(fotoValida('data:image/jpeg;base64,/9j/4AAQSkZJRgABAQ=='), true);
});

test('rechaza lo que no es imagen segura (svg, html, javascript, URLs externas)', () => {
  for (const v of ['data:image/svg+xml;base64,PHN2Zz4=', 'data:text/html;base64,PGI+', 'javascript:alert(1)', 'https://x.com/a.jpg', '', null, undefined, 42]) assert.equal(fotoValida(v), false, String(v));
});

test('rechaza fotos que exceden el tamaño permitido', () => {
  assert.equal(fotoValida('data:image/jpeg;base64,' + 'A'.repeat(5000)), false);
});
