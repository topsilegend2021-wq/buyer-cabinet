// Форматирование для показа покупателю. Деньги везде хранятся целым числом копеек,
// в рубли переводим только здесь, чтобы не терять копейки на дробных числах.

const NBSP = '\u00a0';

export function money(kopecks) {
  const hasKopecks = kopecks % 100 !== 0;
  const digits = hasKopecks ? 2 : 0;
  const rubles = new Intl.NumberFormat('ru-RU', {
    minimumFractionDigits: digits,
    maximumFractionDigits: digits,
    useGrouping: 'always',
  }).format(kopecks / 100);
  return rubles.replace(/\s/g, NBSP) + NBSP + '₽';
}

// plural(3, 'позиция', 'позиции', 'позиций') → 'позиции'
export function plural(n, one, few, many) {
  const tens = n % 100;
  const units = n % 10;
  if (tens >= 11 && tens <= 14) return many;
  if (units === 1) return one;
  if (units >= 2 && units <= 4) return few;
  return many;
}

export function positions(n) {
  return `${n}${NBSP}${plural(n, 'позиция', 'позиции', 'позиций')}`;
}

// «2-3 рабочих дня после оплаты» → «2–3 рабочих дня после оплаты»
export function eta(text) {
  return text.replace(/(\d)-(\d)/g, '$1–$2');
}

// Данные приходят извне, поэтому перед вставкой в HTML экранируем их.
export function esc(value) {
  return String(value)
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;');
}
