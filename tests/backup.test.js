import test from "node:test";
import assert from "node:assert/strict";
import { backupCounts, makeBackup, parseBackup } from "../src/backup.js";

const legacy = () => ({
  darkMode: false,
  accounts: [
    { id: "personal", name: "Personal", color: "#7c6af7" },
    { id: "negocio", name: "Negocio", color: "#00c896" },
  ],
  incomeCategories: ["Ventas"],
  expenseCategories: ["Publicidad"],
  transactions: [
    { id: "v", type: "income", amount: 12500.23, date: "2026-12-01", accountId: "negocio", category: "Ventas", description: "Venta 1" },
    { id: "e", type: "expense", amount: 200, date: "2026-12-04", accountId: "antigua", category: "Insumos" },
  ],
  templates: [{ id: "t1", type: "expense", amount: 500, category: "Publicidad", name: "Redes", frequency: "monthly" }],
});

const reservation = { id: "r1", accountId: "negocio", amount: 800, name: "Pauta", date: "2026-12-02" };

const full = () => {
  const data = {
    ...legacy(),
    reservations: [reservation],
    transfers: [{ id: "tr1", fromAccountId: "negocio", toAccountId: "personal", amount: 100, date: "2026-12-03", description: "Retiro" }],
    scheduled: [{ id: "s1", name: "Venta", type: "income", amount: 12500.23, accountId: "negocio", category: "Ventas", date: "2026-12-01", settledTransactionId: "v" }],
    budgets: [{ id: "b1", month: "2026-12", category: "Publicidad", limit: 2500, accountId: null }],
    reservePayments: [{ transactionId: "pay", reservation: { ...reservation, amount: 100 } }],
  };
  data.transactions.push({ id: "pay", type: "expense", amount: 100, date: "2026-12-05", accountId: "negocio", category: "Publicidad", description: "Parte de la pauta" });
  return data;
};

test("full versioned export and restore retains all financing and planning fields", () => {
  const data = full();
  const raw = makeBackup(data);
  assert.equal(JSON.parse(raw).version, 1);
  const parsed = parseBackup(raw);
  assert.deepEqual(parsed, data);
  assert.deepEqual(backupCounts(parsed).map(item => item[1]), [3, 2, 2, 1, 1, 1, 1, 1]);
});

test("an edited expense may include spending outside its reserved portion", () => {
  const data = full();
  data.transactions.find(t => t.id === "pay").amount = 110;
  assert.deepEqual(parseBackup(makeBackup(data)), data);
});

test("complete naked legacy storage imports with empty new collections", () => {
  const data = legacy();
  assert.deepEqual(parseBackup("\uFEFF" + JSON.stringify(data)), {
    ...data, reservations: [], transfers: [], scheduled: [], budgets: [], reservePayments: [],
  });
});

test("bad JSON, unrelated files and incompatible export versions fail without returning state", () => {
  for (const raw of ["{", "[]", '{"message":"no"}', '{"accounts":[]}', '{"format":"finflow-backup","version":2}', '{"format":"finflow-backup","version":1,"data":null}']) {
    assert.throws(() => parseBackup(raw));
  }
});

test("malformed collection, repeated IDs, invalid date and missing settlement entries reject the whole backup", () => {
  for (const alter of [
    d => { d.transactions[0].amount = "800"; },
    d => { d.accounts[0].color = {}; },
    d => { d.transactions[0].date = "2026-02-29"; },
    d => { d.transactions.push(d.transactions[0]); },
    d => { d.scheduled[0].settledTransactionId = "missing"; },
    d => { d.reservePayments[0].reservation.amount = 199; },
    d => { d.transfers[0].toAccountId = d.transfers[0].fromAccountId; },
    d => { d.budgets[0].month = "2026-13"; },
    d => { d.reservations = null; },
  ]) {
    const data = full();
    alter(data);
    assert.throws(() => parseBackup(JSON.stringify(data)), /inválid/);
  }
});

test("immutable allowlisted fields cannot import prototype properties or unknown metadata", () => {
  const original = JSON.stringify(legacy()).replace('"darkMode":false', '"__proto__":{"polluted":true},"darkMode":false').replace('"name":"Personal"', '"name":"Personal","__proto__":{"polluted":true}');
  const result = parseBackup(original);
  assert.equal(Object.hasOwn(result, "__proto__"), false);
  assert.equal(Object.hasOwn(result.accounts[0], "__proto__"), false);
  assert.equal({}.polluted, undefined);
});
