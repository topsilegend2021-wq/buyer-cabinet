// Точка входа: загружает заявку, следит за состоянием в адресе страницы и обновляет экран.

import { findProblems, invoiceUrl } from './order.js';
import { buildScreen, canMove, DEFAULT_STATE, STAGES, STATES } from './states.js';
import * as view from './view.js';

const $ = (id) => document.getElementById(id);

let order;
let shownState;

// Состояние хранится в адресе (?state=approval), чтобы на любой этап можно было дать ссылку.
function stateFromUrl() {
  const id = new URLSearchParams(location.search).get('state');
  return Object.hasOwn(STATES, id ?? '') ? id : DEFAULT_STATE;
}

function render({ note } = {}) {
  const id = stateFromUrl();
  const screen = buildScreen(order, id);

  $('status').innerHTML = view.statusView(screen, order, note);
  $('payment').innerHTML = view.paymentView(screen, order, invoiceUrl(order.invoice.url, document.baseURI));
  $('status').classList.toggle('needs-action', screen.actionIn === 'status');
  $('payment').classList.toggle('needs-action', screen.actionIn === 'payment');
  view.updateRoute($('route'), screen.stages);
  $('items').innerHTML = view.itemsView(screen);
  $('payer').innerHTML = view.payerView(order);
  $('shipping').innerHTML = view.shippingView(screen);

  for (const button of $('demo').children) {
    button.setAttribute('aria-pressed', String(button.dataset.go === id));
  }
  $('demo-source').textContent =
    id === DEFAULT_STATE ? 'Данные из задания' : 'Смоделированный этап';

  document.title = `${screen.title}. Заявка № ${order.number}`;
  shownState = id;
  return screen;
}

function go(id, note) {
  const url = new URL(location.href);
  url.searchParams.set('state', id);
  url.hash = '';
  history.pushState(null, '', url);
  const screen = render({ note });
  $('live').textContent = note ? `${note} ${screen.title}` : screen.title;
}

function keepVisible(button) {
  const strip = $('demo');
  strip.scrollTo({ left: button.offsetLeft - (strip.clientWidth - button.offsetWidth) / 2 });
}

document.addEventListener('click', (event) => {
  if (event.target.closest('[data-reload]')) {
    location.reload();
    return;
  }
  const button = event.target.closest('[data-go]');
  if (!button) return;

  // Полоса демонстрации открывает любой этап, а кнопки покупателя — только разрешённый переход.
  const fromDemo = $('demo').contains(button);
  if (!fromDemo && !canMove(shownState, button.dataset.go)) return;
  go(button.dataset.go, button.dataset.note);
  if (fromDemo) {
    keepVisible(button);
  } else {
    // Нажатая кнопка исчезла вместе со старым экраном: переводим внимание на новый заголовок.
    keepVisible($('demo').querySelector('[aria-pressed="true"]'));
    $('title').focus({ preventScroll: true });
    window.scrollTo({ top: 0 });
  }
});

// Срабатывает и на «Назад», и на ссылку внутри страницы. Перерисовываем, только если сменился этап.
window.addEventListener('popstate', () => {
  if (!order || stateFromUrl() === shownState) return;
  render();
  keepVisible($('demo').querySelector('[aria-pressed="true"]'));
});

function fail(message) {
  $('status').innerHTML = view.errorView(message);
  document.body.classList.add('is-failed');
}

async function start() {
  try {
    const response = await fetch('materials/order.json');
    if (!response.ok) throw new Error(`HTTP ${response.status}`);
    order = await response.json();
  } catch (error) {
    console.error(error);
    fail('Данные не загрузились. Проверьте интернет и обновите страницу.');
    return;
  }

  const problems = findProblems(order);
  if (problems.length) {
    console.error(problems);
    fail('Суммы в заявке не сходятся, поэтому мы её не показываем. Напишите менеджеру.');
    return;
  }

  $('demo').innerHTML = view.demoView(STATES, stateFromUrl());
  $('route').innerHTML = view.routeView(STAGES);
  render();
  document.body.classList.add('is-ready');
  keepVisible($('demo').querySelector('[aria-pressed="true"]'));
}

start();
