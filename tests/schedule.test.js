import test from 'node:test';
import assert from 'node:assert/strict';
import { isISODate, monthEndISO, projectMonth } from '../src/schedule.js';

const account = 'personal';
const today = '2026-02-15';
const entry = (id, date, type, amount, extra = {}) => ({ id, name: id, date, type, amount, accountId: account, category: 'Otros', ...extra });
const state = {
  transactions: [
    entry('sueldo', '2026-02-01', 'income', 1000.11),
    entry('salida-real', '2026-02-09', 'expense', 100.17),
    entry('venta', '2026-02-02', 'income', 500.10, { accountId: 'negocio' }),
  ],
  reservations: [{ id: 'reserva', amount: 200.12, accountId: account }],
  scheduled: [
    entry('atrasada', '2026-01-30', 'expense', 30.11),
    entry('igual', today, 'income', 25.35),
    entry('compra', '2026-02-28', 'expense', 210.07),
    entry('liquidada', '2026-02-09', 'expense', 100.17, { settledTransactionId: 'salida-real' }),
    entry('negocio', '2026-02-20', 'income', 90, { accountId: 'negocio' }),
    entry('mes siguiente', '2026-03-01', 'expense', 400),
    entry('día falso', '2026-02-31', 'expense', 100),
  ],
};

test('valida fechas calendario y calcula el cierre mensual sin huso horario', () => {
  assert.equal(isISODate('2024-02-29'), true);
  for (const invalid of [null, 20260201, '2026-02-29', '1900-02-29', '2026-04-31', '2026-13-01', '2026-05-00', '2026-2-05', '0000-02-01']) {
    assert.equal(isISODate(invalid), false);
  }
  assert.equal(monthEndISO('2024-02-05'), '2024-02-29');
  assert.equal(monthEndISO('2026-12-01'), '2026-12-31');
  assert.equal(monthEndISO('2026-04-12'), '2026-04-30');
  assert.equal(monthEndISO('2026-02-29'), null);
});

test('proyecta cobros y pagos vencidos y de este mes, sin repetir lo liquidado ni restar reservas', () => {
  const view = projectMonth(state, account, today);
  assert.equal(view.monthEnd, '2026-02-28');
  assert.deepEqual(view.overdue.map(x => x.id), ['atrasada']);
  assert.deepEqual(view.upcoming.map(x => x.id), ['igual', 'compra', 'mes siguiente']);
  assert.deepEqual(view.dueThroughMonthEnd.map(x => x.id), ['atrasada', 'igual', 'compra']);
  assert.equal(view.income, 25.35);
  assert.equal(view.expense, 240.18);
  assert.equal(view.balance, 899.94);
  assert.equal(view.available, 699.82);
  assert.equal(view.projected, 685.11);
});

test('respeta el filtro y acepta un respaldo anterior sin vencimientos', () => {
  const globalView = projectMonth(state, null, today);
  assert.equal(globalView.income, 115.35);
  assert.equal(globalView.projected, 1275.21);
  assert.equal(projectMonth(state, 'negocio', today).projected, 590.1);
  assert.equal(projectMonth({ transactions: [], reservations: [] }, null, today).projected, 0);
});
