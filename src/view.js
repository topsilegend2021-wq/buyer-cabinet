// Превращает готовое состояние экрана в HTML. Решений здесь нет, только показ.

import { esc, eta, money, positions } from './format.js';
import { isPriced } from './order.js';

export function statusView(screen, order, note) {
  const buttons =
    screen.id === 'approval'
      ? `<div class="actions">
          <button class="button button--main" type="button" data-go="awaitingPayment">Согласовать без позиции ${screen.unmatchedId}</button>
          <button class="button" type="button" data-go="matching" data-note="Вернули позицию ${screen.unmatchedId} в подбор, ищем замену.">Попросить замену</button>
        </div>`
      : '';

  return `
    <p class="order-number">Заявка № ${esc(order.number)}</p>
    <h1 id="title" tabindex="-1">${esc(screen.title)}</h1>
    ${note ? `<p class="note">${esc(note)}</p>` : ''}
    <p class="lead">${esc(screen.text)}</p>
    <dl class="steps">
      <div>
        <dt>Что нужно от вас</dt>
        <dd>${esc(screen.todo)}${buttons}</dd>
      </div>
      <div>
        <dt>Что дальше</dt>
        <dd>${esc(screen.next)}</dd>
      </div>
    </dl>`;
}

export function paymentView(screen, order, invoiceHref) {
  const sum = screen.sum
    ? `<p class="sum"><span class="sum__label">${esc(screen.sumLabel)}</span> <strong class="sum__value">${screen.sum.replace('₽', '<span class="ruble">₽</span>')}</strong></p>`
    : '';

  const invoice = screen.hasInvoice
    ? `<a class="button button--main" href="${esc(invoiceHref)}" download="Счёт ${esc(order.invoice.number)}.pdf">
        ${screen.isSumFinal ? 'Скачать счёт' : 'Скачать предварительный счёт'}
      </a>
      <p class="small">Счёт ${esc(order.invoice.number)} на ${positions(screen.matchedCount)}, PDF. Документ учебный, платить по нему нельзя.</p>`
    : '<p class="small">Счёт можно будет скачать здесь же.</p>';

  return `
    <h2 id="payment-title">Оплата</h2>
    <p class="payment-status" data-payment="${screen.payment.id}">${esc(screen.payment.label)}</p>
    ${sum}
    <p class="sum-note">${esc(screen.sumNote)}</p>
    ${invoice}`;
}

export function routeView(stages) {
  return stages
    .map(
      (stage) => `
      <li class="stage" data-stage="${stage.id}">
        <span class="stage__pipe" aria-hidden="true"><span class="stage__fill"></span></span>
        <span class="stage__text">
          <strong>${esc(stage.title)}</strong>
          <span class="stage__caption"></span>
        </span>
      </li>`,
    )
    .join('');
}

// Трубу рисуем один раз, а потом меняем только заполнение: так переход между этапами виден.
export function updateRoute(root, stages) {
  for (const stage of stages) {
    const node = root.querySelector(`[data-stage="${stage.id}"]`);
    node.dataset.status = stage.status;
    node.style.setProperty('--fill', stage.fill);
    node.querySelector('.stage__caption').textContent = stage.caption;
    if (stage.status === 'current' || stage.status === 'waiting') node.setAttribute('aria-current', 'step');
    else node.removeAttribute('aria-current');
  }
}

const NO_OFFER = {
  queued: { title: 'В очереди на подбор', text: 'Цена и срок появятся после подбора' },
  pending: { title: 'Подбираем товар', text: 'Цены пока нет, в сумму позиция не входит' },
  notFound: { title: 'Не нашли у поставщиков', text: 'Цены нет, в сумму позиция не входит' },
  excluded: { title: 'Не вошла в заказ', text: 'Вы согласовали заказ без этой позиции' },
};

function rowView(item) {
  const client = `
    <th class="cell-id" scope="row" role="rowheader">${item.id}</th>
    <td class="cell-client" role="cell" data-label="В вашей заявке">${esc(item.clientName)}</td>`;
  const quantity = `<td class="cell-quantity" role="cell" data-label="Кол-во">${item.quantity}&nbsp;${esc(item.unit)}</td>`;

  if (!isPriced(item)) {
    const offer = NO_OFFER[item.status];
    return `
      <tr id="item-${item.id}" class="row row--empty" data-status="${item.status}" role="row" tabindex="-1">
        ${client}
        <td class="cell-supplier" role="cell" data-label="Наше предложение"><span class="no-offer">${offer.title}</span></td>
        ${quantity}
        <td class="cell-empty" role="cell" colspan="3">${offer.text}</td>
      </tr>`;
  }

  return `
    <tr id="item-${item.id}" class="row" role="row">
      ${client}
      <td class="cell-supplier" role="cell" data-label="Наше предложение">
        <span class="supplier-name">${esc(item.supplierName)}</span>
        <span class="sku">Артикул ${esc(item.supplierSku)}</span>
      </td>
      ${quantity}
      <td class="cell-price" role="cell" data-label="Цена">${money(item.unitPriceKopecks)}</td>
      <td class="cell-total" role="cell" data-label="Сумма">${money(item.lineTotalKopecks)}</td>
      <td class="cell-eta" role="cell" data-label="Отгрузка">${esc(eta(item.shippingEta))}</td>
    </tr>`;
}

const ITEMS_SUMMARY = {
  received: (s) => `${positions(s.items.length)}, все ждут подбора.`,
  matching: (s) => `Подобрали ${s.matchedCount} из ${s.items.length}. <a href="#item-${s.unmatchedId}">Позиция ${s.unmatchedId}</a> ещё в подборе.`,
  approval: (s) => `Подобрали ${s.matchedCount} из ${s.items.length}. Для <a href="#item-${s.unmatchedId}">позиции ${s.unmatchedId}</a> товара не нашли.`,
};
const summaryForOrder = (s) =>
  `В заказе ${positions(s.matchedCount)}. <a href="#item-${s.unmatchedId}">Позиция ${s.unmatchedId}</a> в него не вошла.`;

export function itemsView(screen) {
  const summary = (ITEMS_SUMMARY[screen.id] ?? summaryForOrder)(screen);
  const footer = screen.sum
    ? `<tfoot role="rowgroup">
        <tr role="row">
          <th class="foot-label" role="rowheader" scope="row" colspan="5">${esc(screen.sumLabel)}${
            screen.isSumFinal ? '' : `<span class="foot-note">Без позиции ${screen.unmatchedId}, итог ещё изменится</span>`
          }</th>
          <td class="foot-sum" role="cell">${screen.sum}</td>
          <td class="foot-rest" role="cell"></td>
        </tr>
      </tfoot>`
    : '';

  return `
    <h2 id="items-title">Товары</h2>
    <p class="items-summary">${summary}</p>
    <table class="items" role="table" aria-labelledby="items-title">
      <thead role="rowgroup">
        <tr role="row">
          <th role="columnheader" scope="col">№</th>
          <th role="columnheader" scope="col">В вашей заявке</th>
          <th role="columnheader" scope="col">Наше предложение</th>
          <th role="columnheader" scope="col" class="num">Кол-во</th>
          <th role="columnheader" scope="col" class="num">Цена</th>
          <th role="columnheader" scope="col" class="num">Сумма</th>
          <th role="columnheader" scope="col">Отгрузка</th>
        </tr>
      </thead>
      <tbody role="rowgroup">${screen.items.map(rowView).join('')}</tbody>
      ${footer}
    </table>`;
}

export function payerView({ payer }) {
  return `
    <h2 id="payer-title">Плательщик</h2>
    <dl class="facts">
      <div><dt>Организация</dt><dd>${esc(payer.name)}</dd></div>
      <div><dt>ИНН</dt><dd>${esc(payer.inn)}</dd></div>
      <div><dt>КПП</dt><dd>${esc(payer.kpp)}</dd></div>
      <div><dt>Адрес</dt><dd>${esc(payer.address)}</dd></div>
      <div><dt>Почта</dt><dd>${esc(payer.email)}</dd></div>
    </dl>
    <p class="small">Эти реквизиты стоят в счёте. ${esc(payer.note)}</p>`;
}

export function shippingView(screen) {
  const body = screen.etaGroups.length
    ? `<dl class="facts">${screen.etaGroups
        .map((group) => `<div><dt>${positions(group.count)}</dt><dd>${esc(eta(group.eta))}</dd></div>`)
        .join('')}</dl>
       <p class="small">Срок для каждого товара указан в таблице.</p>`
    : '<p class="small">Сроки станут известны после подбора товаров.</p>';
  return `<h2 id="shipping-title">Сроки отгрузки</h2>${body}`;
}

export function demoView(states, activeId) {
  return Object.entries(states)
    .map(
      ([id, state]) =>
        `<button type="button" data-go="${id}" aria-pressed="${id === activeId}">${esc(state.demo)}</button>`,
    )
    .join('');
}

export function errorView(message) {
  return `
    <h1 id="title" tabindex="-1">Не получилось открыть заявку</h1>
    <p class="lead">${esc(message)}</p>
    <button class="button button--main" type="button" data-reload>Обновить страницу</button>`;
}
