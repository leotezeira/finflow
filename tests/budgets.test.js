import test from 'node:test';
import assert from 'node:assert/strict';
import { budgetUsage, isBudgetMonth, sameBudgetScope, visibleBudgets } from '../src/budgets.js';

const household = { id: '1', month: '2026-12', category: 'Comida', limit: 100.3 };
const personal = { ...household, id: '2', accountId: 'personal' };
const work = { ...personal, id: '3', accountId: 'negocio' };
const entry = (amount, date = '2026-12-01', accountId = 'personal', type = 'expense', category = 'comida') => ({amount, date, accountId, type, category});

test('uses only actual expenses in the same month and category, with exact cents', () => {
  const transactions = [
    entry(12.6), entry(10.1, '2026-12-02', 'personal', 'expense', '  COMIDA '), entry(14.9, '2026-12-03', 'negocio'),
    entry(800, '2026-12-03', 'negocio', 'income'), entry(900, '2026-12-03', 'personal', 'transfer'),
    entry(700, '2026-11-30'), entry(500, '2027-01-01'), entry(111, '2026-12-13', 'personal', 'expense', 'Servicios'),
    entry(112, '2026-12-invalid'), entry(-120), entry(NaN),
  ];
  assert.deepEqual(
    [budgetUsage(transactions, household).spent, budgetUsage(transactions, personal).spent, budgetUsage(transactions, work).spent],
    [37.6, 22.7, 14.9],
  );
  assert.equal(budgetUsage(transactions, household).remaining, 62.7);
});

test('distinguishes remaining, exact cap, and exceeded amounts', () => {
  assert.deepEqual(budgetUsage([], personal), { spent:0, remaining:100.3, exceeded:0, usage:0, status:'available' });
  assert.deepEqual(budgetUsage([entry(100), entry(0.3)], personal), { spent:100.3, remaining:0, exceeded:0, usage:1, status:'reached' });
  const over = budgetUsage([entry(100.32)], personal);
  assert.equal(over.remaining, 0);
  assert.equal(over.exceeded, .02);
  assert.ok(over.usage > 1);
  assert.equal(over.status, 'exceeded');
});

test('month view includes general limits with the active account and excludes other scopes', () => {
  const otherMonth = { ...personal, id: '4', month: '2026-11' };
  const budgets = [household, personal, work, otherMonth];
  assert.deepEqual(visibleBudgets(budgets,'2026-12','personal').map(x => x.id), ['1','2']);
  assert.deepEqual(visibleBudgets(budgets,'2026-12','all').map(x => x.id), ['1','2','3']);
  assert.deepEqual(visibleBudgets(budgets,'2026-11','personal').map(x => x.id), ['4']);
});

test('duplicate scope normalization and month validation', () => {
  assert.ok(sameBudgetScope(household, { ...household, category:' comida ', accountId:null }));
  assert.ok(!sameBudgetScope(household, personal));
  assert.ok(!sameBudgetScope(personal, { ...personal, month:'2026-11' }));
  assert.ok(isBudgetMonth('2026-12'));
  for (const value of ['2026-00','2026-13','26-01','2026-1','2026-01-01',null]) assert.ok(!isBudgetMonth(value));
});
