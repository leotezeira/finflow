import { accountSummary, todayISO } from './finance.js';

const isoDatePattern = /^([0-9]{4})-([0-9]{2})-([0-9]{2})$/;
const toCents = value => Math.round((value + Number.EPSILON) * 100);

function daysInMonth(year, month) {
  if (month === 2) return year % 4 === 0 && (year % 100 !== 0 || year % 400 === 0) ? 29 : 28;
  return [4, 6, 9, 11].includes(month) ? 30 : 31;
}

export function isISODate(value) {
  if (typeof value !== 'string') return false;
  const match = isoDatePattern.exec(value);
  if (!match) return false;
  const [year, month, day] = match.slice(1).map(Number);
  return year >= 1 && month >= 1 && month <= 12 && day >= 1 && day <= daysInMonth(year, month);
}

export function monthEndISO(date) {
  if (!isISODate(date)) return null;
  const [year, month] = date.split('-').map(Number);
  return date.slice(0, 7) + '-' + daysInMonth(year, month);
}

export function projectMonth(state, accountId = null, today = todayISO()) {
  const monthEnd = monthEndISO(today);
  const { balance, available, reserved } = accountSummary(state, accountId);
  const pending = (state.scheduled ?? []).filter(item =>
    !item.settledTransactionId &&
    (!accountId || item.accountId === accountId) &&
    isISODate(item.date) &&
    ['income', 'expense'].includes(item.type) &&
    Number.isFinite(item.amount) && item.amount > 0 && Number.isSafeInteger(toCents(item.amount))
  ).sort((a, b) => a.date.localeCompare(b.date) || a.name.localeCompare(b.name, 'es'));
  let incomeCents = 0;
  let expenseCents = 0;
  const dueThroughMonthEnd = monthEnd ? pending.filter(item => item.date <= monthEnd) : [];
  for (const item of dueThroughMonthEnd) {
    if (item.type === 'income') incomeCents += toCents(item.amount);
    else expenseCents += toCents(item.amount);
  }
  return {
    monthEnd,
    pending,
    dueThroughMonthEnd,
    overdue: monthEnd ? pending.filter(item => item.date < today) : [],
    upcoming: monthEnd ? pending.filter(item => item.date >= today) : pending,
    balance,
    available,
    reserved,
    income: incomeCents / 100,
    expense: expenseCents / 100,
    projected: (toCents(balance) + incomeCents - expenseCents) / 100,
  };
}
