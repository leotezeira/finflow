import { categoryKey } from './finance.js';

const monthPattern = /^\d{4}-(0[1-9]|1[0-2])$/;
const datePattern = /^\d{4}-(0[1-9]|1[0-2])-(0[1-9]|[12]\d|3[01])$/;
const toCents = amount => Number.isFinite(amount) ? Math.round((amount + Number.EPSILON) * 100) : 0;

export const isBudgetMonth = value => typeof value === 'string' && monthPattern.test(value);
export const sameBudgetScope = (a, b) => a.month === b.month
  && categoryKey(a.category) === categoryKey(b.category)
  && (a.accountId || null) === (b.accountId || null);

export function budgetUsage(transactions, budget) {
  const cat = categoryKey(budget.category);
  const amount = isBudgetMonth(budget.month) && cat
    ? transactions.reduce((total, item) => {
      if (item.type !== 'expense' || !datePattern.test(item.date) || !item.date.startsWith(budget.month + '-')
          || categoryKey(item.category) !== cat || (budget.accountId && item.accountId !== budget.accountId)
          || !Number.isFinite(item.amount) || item.amount <= 0) return total;
      return total + toCents(item.amount);
    }, 0)
    : 0;
  const limit = Math.max(0, toCents(budget.limit));
  const difference = limit - amount;
  return {
    spent: amount / 100,
    remaining: Math.max(0, difference) / 100,
    exceeded: Math.max(0, -difference) / 100,
    usage: limit ? amount / limit : 0,
    status: difference < 0 ? 'exceeded' : difference === 0 ? 'reached' : 'available',
  };
}

export function visibleBudgets(budgets, month, accountId) {
  return budgets.filter(budget => budget.month === month
    && (!accountId || accountId === 'all' || !budget.accountId || budget.accountId === accountId));
}
