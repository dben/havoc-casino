/** Format whole dollars: 10000 -> "$10,000", -250 -> "-$250". */
export function formatMoney(n) {
  const sign = n < 0 ? '-' : '';
  return `${sign}$${Math.abs(Math.round(n)).toLocaleString('en-US')}`;
}
