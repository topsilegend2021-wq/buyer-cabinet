import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { findProblems, groupByEta, invoiceUrl, total } from '../src/order.js';

const read = (name) => readFileSync(new URL(`../materials/${name}`, import.meta.url));
const order = JSON.parse(read('order.json'));

test('учебные данные сходятся: строки, итог и число позиций', () => {
  assert.deepEqual(findProblems(order), []);
  assert.equal(total(order.items), 13178600);
});

test('позиция без цены не попадает в итог', () => {
  const [priced, unpriced] = [order.items[0], order.items[9]];
  assert.equal(unpriced.unitPriceKopecks, null);
  assert.equal(total([priced, unpriced]), priced.lineTotalKopecks);
});

test('ошибка в сумме или количестве обнаруживается', () => {
  const broken = structuredClone(order);
  broken.items[0].lineTotalKopecks += 100;
  assert.equal(findProblems(broken).length, 2); // не сходится строка и общий итог
});

test('сроки: 7 позиций за 2-3 дня и 2 позиции за 5-7 дней', () => {
  assert.deepEqual(groupByEta(order.items).map((group) => group.count), [7, 2]);
});

test('ссылка на счёт работает и в корне сайта, и в подпапке', () => {
  const { url } = order.invoice;
  assert.equal(invoiceUrl(url, 'https://user.github.io/buyer-cabinet/?state=approval'), 'https://user.github.io/buyer-cabinet/materials/invoice-demo.pdf');
  assert.equal(invoiceUrl(url, 'http://localhost:8080/'), 'http://localhost:8080/materials/invoice-demo.pdf');
});

test('файл счёта на месте, и это PDF', () => {
  assert.equal(read(order.invoice.filename).subarray(0, 5).toString(), '%PDF-');
});
