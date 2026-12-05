import test from 'node:test';
import assert from 'node:assert/strict';
import { loadState, reducer, saveState, accountSummary, parseAmount, STORAGE_KEY } from '../src/finance.js';

function store(value) {
  return { raw: JSON.stringify(value), getItem(key) { assert.equal(key, STORAGE_KEY); return this.raw; }, setItem(key, raw) { assert.equal(key, STORAGE_KEY); this.raw = raw; } };
}
const tx = (id, type, amount, accountId, category = type === 'income' ? 'Ventas' : 'Comida') => ({ id, type, amount, accountId, category, date: '2026-12-01', description: '' });
const withTx = (state, ...transactions) => transactions.reduce((s, t) => reducer(s, { type: 'ADD_TX', payload: t }), state);

test('el historial anterior se conserva y se recuperan las cuentas requeridas', () => {
  const old = [tx('viejo', 'expense', 41.5, 'trading')];
  const storage = store({ transactions: old, accounts: [{ id: 'trading', name: 'Trading' }], darkMode: false });
  const s = loadState(storage);
  assert.deepEqual(s.transactions, old);
  assert.deepEqual(s.accounts.map(a => a.id), ['trading', 'personal', 'negocio']);
  assert.deepEqual(s.reservations, []);
  assert.equal(s.darkMode, false);
  saveState(s, storage);
  assert.deepEqual(loadState(storage), s);
});
test('agregar y renombrar categorías conserva transacciones y plantillas', () => {
  let s = withTx(loadState(store({})), tx('t1', 'expense', 200, 'personal', '  Cafés   con  clientes '));
  s = reducer(s, {type:'ADD_TEMPLATE', payload:{ id:'plantilla', type:'expense', category:'cafés con clientes', amount:200 }});
  assert.equal(s.transactions[0].category, 'Cafés con clientes');
  assert.equal(s.templates[0].category, 'Cafés con clientes');
  assert.equal(reducer(s, {type:'ADD_CAT', payload:{ kind:'expense', name:'CAFÉS CON CLIENTES' }}), s);
  assert.equal(reducer(s, {type:'DEL_CAT', payload:{ kind:'expense', name:'Cafés con clientes' }}), s);
  s = reducer(s, {type:'RENAME_CAT', payload:{ kind:'expense', previous:'Cafés con clientes', name:'Reuniones' }});
  assert.equal(s.transactions[0].category, 'Reuniones');
  assert.equal(s.templates[0].category, 'Reuniones');
});
test('reservar y liberar dinero no crea egresos y respeta el saldo de la cuenta', () => {
  let s = withTx(loadState(store({})), tx('a', 'income', 500.3, 'personal'), tx('b', 'expense', 0.1, 'personal'), tx('c', 'income', 100.2, 'negocio'));
  const reservation = { id:'r1', name:'Alquiler', amount:500.15, accountId:'personal', date:'2026-12-05' };
  assert.equal(reducer(s, { type:'ADD_RESERVATION', payload:{ ...reservation, amount:500.21 } }), s);
  s = reducer(s, { type:'ADD_RESERVATION', payload:reservation });
  assert.deepEqual(accountSummary(s, 'personal'), { income:500.3, expense:0.1, balance:500.2, reserved:500.15, available:0.05 });
  assert.equal(accountSummary(s, 'negocio').available, 100.2);
  assert.equal(s.transactions.length, 3);
  assert.equal(accountSummary(reducer(s,{type:'RELEASE_RESERVATION',payload:'r1'}),'personal').available, 500.2);
});
test('reclasificar ingreso cambia la cuenta, no el saldo consolidado ni la cantidad de movimientos', () => {
  const s = withTx(loadState(store({})), tx('a','income',8500,'personal'),tx('b','expense',1000,'negocio'));
  const next = reducer(s,{type:'MOVE_INCOME',payload:{ id:'a',accountId:'negocio' }});
  assert.equal(next.transactions.length, 2);
  assert.equal(accountSummary(next).balance, accountSummary(s).balance);
  assert.equal(accountSummary(next, 'negocio').income, 8500);
  assert.equal(accountSummary(next, 'personal').income, 0);
  assert.equal(reducer(next,{type:'MOVE_INCOME',payload:{id:'b',accountId:'personal'}}), next);
});
test('montos argentinos y montos inválidos', () => {
  assert.equal(parseAmount('12.540,35'), 12540.35);
  assert.equal(parseAmount('12.540'), 12540);
  assert.equal(parseAmount('250.50'), 250.5);
  assert.equal(parseAmount('250,50'), 250.5);
  for (const invalid of ['0','-100','1e5','12 pesos','1,234.50','100,123','']) assert.equal(parseAmount(invalid),null);
});
