// Расчёты по заявке. Здесь нет ни HTML, ни обращений к странице, поэтому всё легко проверить тестами.

export const isPriced = (item) => item.unitPriceKopecks !== null;

// Итог считаем только по позициям с ценой. Позиция без цены не равна позиции за 0 ₽.
export function total(items) {
  return items.filter(isPriced).reduce((sum, item) => sum + item.lineTotalKopecks, 0);
}

// Сверяем данные до показа: лучше сообщить об ошибке, чем показать неверную сумму.
export function findProblems(order) {
  const problems = [];
  for (const item of order.items) {
    if (isPriced(item) && item.quantity * item.unitPriceKopecks !== item.lineTotalKopecks) {
      problems.push(`Позиция ${item.id}: количество × цена не равно сумме`);
    }
  }
  if (total(order.items) !== order.totalKopecks) {
    problems.push('Сумма позиций не равна итогу заявки');
  }
  if (order.items.length !== order.totalCount) {
    problems.push('Число позиций не равно указанному в заявке');
  }
  if (order.items.filter(isPriced).length !== order.processedCount) {
    problems.push('Число подобранных позиций не равно указанному в заявке');
  }
  return problems;
}

// Сколько позиций отгрузят в каждый срок: [{ eta: '2-3 рабочих дня…', count: 7 }, …]
export function groupByEta(items) {
  const groups = new Map();
  for (const item of items.filter(isPriced)) {
    groups.set(item.shippingEta, (groups.get(item.shippingEta) ?? 0) + 1);
  }
  return [...groups].map(([eta, count]) => ({ eta, count }));
}

// В order.json путь к счёту начинается со слэша. На GitHub Pages сайт лежит в подпапке,
// и такой путь увёл бы мимо неё, поэтому строим адрес относительно страницы.
export function invoiceUrl(url, pageUrl) {
  return new URL(url.replace(/^\/+/, ''), pageUrl).href;
}
