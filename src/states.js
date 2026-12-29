// Состояния заявки глазами покупателя.
//
// Обработка и оплата — две независимые шкалы:
//   stage   — на каком этапе работа с заявкой (труба на странице);
//   payment — что с деньгами (блок «Оплата»).
// Экран однозначно задаётся одним состоянием из STATES.

import { money, positions, eta } from './format.js';
import { groupByEta, isPriced, total } from './order.js';

export const STAGES = [
  { id: 'received', title: 'Заявка принята' },
  { id: 'matching', title: 'Подбор товаров' },
  { id: 'approval', title: 'Согласование' },
  { id: 'shipping', title: 'Отгрузка' },
  { id: 'completed', title: 'Выполнена' },
];

export const PAYMENTS = {
  early: 'Платить пока рано',
  due: 'Ждём оплату',
  paid: 'Оплачено',
};

export const DEFAULT_STATE = 'matching'; // так выглядят учебные данные: 9 из 10, не оплачено

export const STATES = {
  received: { demo: 'Принята', stage: 'received', payment: 'early', next: ['matching'] },
  matching: { demo: 'Подбор', stage: 'matching', payment: 'early', next: ['approval'] },
  // Единственная развилка: покупатель либо соглашается, либо просит искать дальше.
  approval: { demo: 'Согласование', stage: 'approval', payment: 'early', next: ['awaitingPayment', 'matching'] },
  awaitingPayment: { demo: 'Оплата', stage: 'shipping', payment: 'due', next: ['shipping'] },
  shipping: { demo: 'Отгрузка', stage: 'shipping', payment: 'paid', next: ['completed'] },
  completed: { demo: 'Выполнена', stage: 'completed', payment: 'paid', next: [] },
};

export const canMove = (from, to) => STATES[from].next.includes(to);

// Что стало с позицией, для которой в учебных данных нет предложения.
const UNMATCHED_STATUS = {
  matching: 'pending',
  approval: 'notFound',
  awaitingPayment: 'excluded',
  shipping: 'excluded',
  completed: 'excluded',
};

function itemsFor(order, stateId) {
  return order.items.map((item) => {
    if (stateId === 'received') {
      // До подбора нет ни товаров поставщика, ни цен.
      return {
        ...item,
        supplierName: null,
        supplierSku: null,
        unitPriceKopecks: null,
        lineTotalKopecks: null,
        shippingEta: null,
        status: 'queued',
      };
    }
    return isPriced(item) ? item : { ...item, status: UNMATCHED_STATUS[stateId] };
  });
}

function stagesFor(stateId, matched, all) {
  const current = STAGES.findIndex((stage) => stage.id === STATES[stateId].stage);
  const captions = {
    received: 'Сейчас',
    matching: `Сейчас, ${matched} из ${all}`,
    approval: 'Ждём ваше решение',
    awaitingPayment: 'Начнём после оплаты',
    shipping: 'Сейчас',
    completed: 'Готово',
  };
  return STAGES.map((stage, index) => {
    if (index < current) return { ...stage, status: 'done', fill: 1, caption: 'Готово' };
    if (index > current) return { ...stage, status: 'ahead', fill: 0, caption: 'Впереди' };
    if (stateId === 'completed') return { ...stage, status: 'done', fill: 1, caption: captions.completed };
    if (stateId === 'awaitingPayment') return { ...stage, status: 'waiting', fill: 0, caption: captions[stateId] };
    const fill = stateId === 'matching' ? matched / all : 0.5;
    return { ...stage, status: 'current', fill, caption: captions[stateId] };
  });
}

function textsFor(stateId, f) {
  switch (stateId) {
    case 'received':
      return {
        title: 'Заявка принята',
        text: `Получили ваш список: ${positions(f.all)}. Менеджер проверяет его и передаёт в подбор.`,
        todo: 'Ничего. Мы уже занимаемся заявкой.',
        next: 'Подберём товары у поставщиков. Цены и сроки появятся на этой странице.',
        sumNote: 'Сумма появится, когда подберём первые товары.',
      };
    case 'matching':
      return {
        title: `Подбираем товары, готово ${f.matched} из ${f.all}`,
        text: `Осталась одна позиция: ${f.unmatchedName}. По остальным уже есть цены и сроки отгрузки.`,
        todo: 'Ничего. Можно заранее сверить подобранные товары со своим списком.',
        next: 'Закончим подбор и попросим вас проверить предложение целиком.',
        sumLabel: `За ${f.matched} подобранных позиций`,
        sumNote: `Это не конечная сумма. Позиция ${f.unmatchedId} сюда не входит: когда у неё появится цена, итог изменится.`,
      };
    case 'approval':
      return {
        title: 'Проверьте предложение',
        text: `Подобрали ${f.matched} из ${f.all}. ${f.unmatchedName} у поставщиков не нашли, в сумму эта позиция не входит.`,
        todo: `Сверьте товары и решите, что делать с позицией ${f.unmatchedId}.`,
        next: 'Когда согласуете состав, сумма станет окончательной и счёт можно будет оплатить.',
        sumLabel: `За ${f.matched} подобранных позиций`,
        sumNote: `Если попросите замену для позиции ${f.unmatchedId}, итог изменится.`,
      };
    case 'awaitingPayment':
      return {
        title: 'Заказ согласован, ждём оплату',
        text: `В заказе ${positions(f.matched)}. Состав и цены больше не изменятся.`,
        todo: 'Скачайте счёт и оплатите его.',
        next: 'Получим оплату и начнём собирать заказ. Этап сменится сам.',
        sumLabel: 'Итого к оплате',
        sumNote: 'Сумма окончательная. Отдельное начисление НДС не предусмотрено.',
      };
    case 'shipping':
      return {
        title: 'Оплата получена, готовим отгрузку',
        text: `Сроки зависят от товара: ${f.etaSummary}.`,
        todo: 'Ничего. Заказ собираем мы.',
        next: 'Отгрузим все позиции и закроем заявку.',
        sumLabel: 'Оплачено',
        sumNote: `Счёт на ${positions(f.matched)} оплачен полностью.`,
      };
    case 'completed':
      return {
        title: 'Заявка выполнена',
        text: `Отгрузили все согласованные товары: ${positions(f.matched)}.`,
        todo: 'Ничего, заявка закрыта.',
        next: 'Счёт останется на этой странице, его можно скачать в любой момент.',
        sumLabel: 'Оплачено',
        sumNote: `Счёт на ${positions(f.matched)} оплачен полностью.`,
      };
  }
}

// Собирает всё, что нужно странице для одного состояния. Исходную заявку не меняет.
export function buildScreen(order, stateId) {
  const state = STATES[stateId];
  const items = itemsFor(order, stateId);
  const matched = order.items.filter(isPriced);
  const unmatched = order.items.find((item) => !isPriced(item));
  const etaGroups = groupByEta(items);

  const facts = {
    all: order.items.length,
    matched: matched.length,
    unmatchedId: unmatched.id,
    unmatchedName: unmatched.clientName,
    etaSummary: etaGroups
      .map((group) => `${positions(group.count)} — ${eta(group.eta)}`)
      .join(', '),
  };

  const hasPrices = items.some(isPriced);
  return {
    id: stateId,
    ...textsFor(stateId, facts),
    stages: stagesFor(stateId, matched.length, order.items.length),
    payment: { id: state.payment, label: PAYMENTS[state.payment] },
    // Где от покупателя ждут действия: 'status', 'payment' или нигде.
    actionIn: { approval: 'status', awaitingPayment: 'payment' }[stateId] ?? null,
    items,
    etaGroups,
    unmatchedId: unmatched.id,
    matchedCount: matched.length,
    sum: hasPrices ? money(total(items)) : null,
    isSumFinal: state.payment !== 'early',
    hasInvoice: hasPrices,
  };
}
