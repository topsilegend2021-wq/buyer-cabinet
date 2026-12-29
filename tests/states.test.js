import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { buildScreen, canMove, DEFAULT_STATE, STATES } from '../src/states.js';

const order = JSON.parse(readFileSync(new URL('../materials/order.json', import.meta.url)));
const SUM = '131\u00a0786\u00a0₽';
const screens = Object.fromEntries(Object.keys(STATES).map((id) => [id, buildScreen(order, id)]));

test('по умолчанию показываем этап из учебных данных: подобрано 9 из 10', () => {
  const screen = screens[DEFAULT_STATE];
  assert.equal(screen.title, 'Подбираем товары, готово 9 из 10');
  assert.equal(screen.stages[1].fill, 0.9);
  assert.equal(screen.items[9].status, 'pending');
});

test('переходы: вперёд по порядку, назад только из согласования в подбор', () => {
  assert.ok(canMove('received', 'matching'));
  assert.ok(canMove('matching', 'approval'));
  assert.ok(canMove('approval', 'awaitingPayment'));
  assert.ok(canMove('approval', 'matching'));
  assert.ok(canMove('awaitingPayment', 'shipping'));
  assert.ok(canMove('shipping', 'completed'));

  assert.ok(!canMove('matching', 'awaitingPayment'), 'оплатить несогласованный заказ нельзя');
  assert.ok(!canMove('awaitingPayment', 'matching'), 'после согласования состав не меняется');
  assert.ok(!canMove('completed', 'received'));
});

test('до подбора нет ни цен, ни счёта', () => {
  assert.equal(screens.received.sum, null);
  assert.equal(screens.received.hasInvoice, false);
  assert.ok(screens.received.items.every((item) => item.status === 'queued' && item.supplierName === null));
});

test('на всех этапах с ценами сумма совпадает со счётом', () => {
  for (const [id, screen] of Object.entries(screens)) {
    if (id !== 'received') assert.equal(screen.sum, SUM, id);
  }
});

test('действие покупателя нужно только на согласовании и при оплате', () => {
  const actions = Object.entries(screens).filter(([, screen]) => screen.actionIn).map(([id, screen]) => [id, screen.actionIn]);
  assert.deepEqual(actions, [['approval', 'status'], ['awaitingPayment', 'payment']]);
});

test('оплата меняется отдельно от этапа обработки', () => {
  // Этап один и тот же, «Отгрузка», а оплата разная.
  assert.equal(STATES.awaitingPayment.stage, STATES.shipping.stage);
  assert.equal(screens.awaitingPayment.payment.label, 'Ждём оплату');
  assert.equal(screens.shipping.payment.label, 'Оплачено');
});

test('показ этапа не меняет исходную заявку', () => {
  const copy = structuredClone(order);
  Object.keys(STATES).forEach((id) => buildScreen(copy, id));
  assert.deepEqual(copy, order);
});
