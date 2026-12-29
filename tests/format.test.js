import test from 'node:test';
import assert from 'node:assert/strict';
import { esc, eta, money, plural, positions } from '../src/format.js';

test('деньги: пробелы между разрядами, копейки только когда они есть', () => {
  assert.equal(money(13178600), '131\u00a0786\u00a0₽');
  assert.equal(money(203800), '2\u00a0038\u00a0₽');
  assert.equal(money(90550), '905,50\u00a0₽');
});

test('склонение: 1 позиция, 2 позиции, 5 и 11 позиций', () => {
  assert.equal(positions(1), '1\u00a0позиция');
  assert.equal(positions(2), '2\u00a0позиции');
  assert.equal(positions(9), '9\u00a0позиций');
  assert.equal(positions(11), '11\u00a0позиций');
  assert.equal(plural(21, 'позиция', 'позиции', 'позиций'), 'позиция');
});

test('срок отгрузки: дефис между числами меняем на тире', () => {
  assert.equal(eta('2-3 рабочих дня после оплаты'), '2–3 рабочих дня после оплаты');
});

test('HTML из данных экранируется', () => {
  assert.equal(esc('<b>"Труба" & муфта</b>'), '&lt;b&gt;&quot;Труба&quot; &amp; муфта&lt;/b&gt;');
});
