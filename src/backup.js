export const BACKUP_VERSION = 1;
export const MAX_BACKUP_BYTES = 12 * 1024 * 1024;
const FORMAT = "finflow-backup";

const record = value => value !== null && typeof value === "object" && !Array.isArray(value);
const nonempty = value => typeof value === "string" && value.trim().length > 0;
const text = value => typeof value === "string";
const money = value => Number.isFinite(value) && value > 0 && Number.isSafeInteger(Math.round(value * 100));
const month = value => text(value) && /^\d{4}-(0[1-9]|1[0-2])$/.test(value);
const movementType = value => value === "income" || value === "expense";
const optional = (value, check) => value == null || check(value);
const own = (object, name) => Object.hasOwn(object, name);
const validDate = value => {
  if (!text(value) || !/^\d{4}-(0[1-9]|1[0-2])-(0[1-9]|[12]\d|3[01])$/.test(value)) return false;
  const day = new Date(value + "T00:00:00.000Z");
  return !Number.isNaN(day.getTime()) && day.toISOString().slice(0, 10) === value;
};

const reservation = row => nonempty(row.id) && nonempty(row.accountId) && nonempty(row.name) &&
  money(row.amount) && validDate(row.date);
const requires = (row, validators) => Object.entries(validators).every(([name, valid]) => valid(row[name]));
const validators = {
  accounts: row => requires(row, { id: nonempty, name: nonempty, color: v => /^#[0-9a-f]{6}$/i.test(v) && text(v) }),
  transactions: row => requires(row, { id: nonempty, type: movementType, amount: money, category: nonempty,
    date: validDate, accountId: text, description: v => optional(v, text) }),
  templates: row => requires(row, { id: nonempty, type: movementType, amount: money, category: nonempty,
    name: nonempty, frequency: v => ["daily", "weekly", "monthly"].includes(v) }),
  reservations: reservation,
  transfers: row => requires(row, { id: nonempty, fromAccountId: nonempty, toAccountId: nonempty,
    amount: money, date: validDate, description: v => optional(v, text) }) && row.fromAccountId !== row.toAccountId,
  scheduled: row => requires(row, { id: nonempty, name: nonempty, type: movementType, amount: money,
    accountId: nonempty, category: nonempty, date: validDate, settledTransactionId: v => optional(v, nonempty) }),
  budgets: row => requires(row, { id: nonempty, month, category: nonempty, limit: money, accountId: v => optional(v, text) }),
  reservePayments: row => nonempty(row.transactionId) && record(row.reservation) && reservation(row.reservation),
};
const requiredArrays = ["accounts", "incomeCategories", "expenseCategories", "transactions", "templates"];
const optionalArrays = ["reservations", "transfers", "scheduled", "budgets", "reservePayments"];
const fieldLabels = {
  accounts: "cuentas", incomeCategories: "categorías de ingresos", expenseCategories: "categorías de gastos",
  transactions: "movimientos", templates: "plantillas", reservations: "reservas", transfers: "transferencias",
  scheduled: "vencimientos", budgets: "presupuestos", reservePayments: "pagos desde reservas",
};
const trimRow = (row, keys) => Object.fromEntries(keys.filter(key => own(row, key)).map(key => [key, row[key]]));
const keysByArray = {
  accounts: ["id", "name", "color"],
  transactions: ["id", "type", "amount", "category", "date", "accountId", "description"],
  templates: ["id", "type", "amount", "category", "name", "frequency"],
  reservations: ["id", "accountId", "name", "amount", "date"],
  transfers: ["id", "fromAccountId", "toAccountId", "amount", "date", "description"],
  scheduled: ["id", "name", "type", "amount", "accountId", "category", "date", "settledTransactionId"],
  budgets: ["id", "month", "category", "limit", "accountId"],
  reservePayments: ["transactionId", "reservation"],
};

function invalid(field) {
  return new Error(field ? `La copia tiene datos inválidos en ${fieldLabels[field]}.` : "El archivo no es una copia de Finflow válida.");
}

function readData(data) {
  if (!record(data) || !requiredArrays.every(field => own(data, field)) ||
      (own(data, "darkMode") && typeof data.darkMode !== "boolean")) throw invalid();
  const result = { darkMode: data.darkMode ?? true };
  for (const field of [...requiredArrays, ...optionalArrays]) {
    if (!own(data, field)) {
      result[field] = [];
      continue;
    }
    const array = data[field];
    if (!Array.isArray(array)) throw invalid(field);
    if (!validators[field]) {
      if (!array.every(nonempty)) throw invalid(field);
      result[field] = [...array];
      continue;
    }
    const identities = new Set();
    result[field] = array.map(row => {
      if (!record(row) || !validators[field](row)) throw invalid(field);
      const key = field === "reservePayments" ? row.transactionId : row.id;
      if (identities.has(key)) throw invalid(field);
      identities.add(key);
      const clean = trimRow(row, keysByArray[field]);
      if (field === "reservePayments") clean.reservation = trimRow(clean.reservation, keysByArray.reservations);
      return clean;
    });
  }
  // Existing records can legitimately refer to an old account or a removed category.
  // Payment/settlement links, however, must point to a movement in this same backup.
  const transactions = new Map(result.transactions.map(tx => [tx.id, tx]));
  const settledIds = new Set();
  for (const row of result.scheduled) {
    if (row.settledTransactionId == null) continue;
    const tx = transactions.get(row.settledTransactionId);
    if (!tx || settledIds.has(tx.id)) throw invalid("scheduled");
    settledIds.add(tx.id);
  }
  for (const row of result.reservePayments) {
    const tx = transactions.get(row.transactionId);
    if (!tx || tx.type !== "expense" || tx.accountId !== row.reservation.accountId ||
        Math.round(tx.amount * 100) < Math.round(row.reservation.amount * 100)) throw invalid("reservePayments");
  }
  return result;
}

export function parseBackup(raw) {
  if (!text(raw) || raw.length > MAX_BACKUP_BYTES) throw new Error("La copia es demasiado grande o no tiene un formato válido.");
  let blob;
  try { blob = JSON.parse(raw.replace(/^\uFEFF/, "")); }
  catch { throw invalid(); }
  if (!record(blob)) throw invalid();
  if (own(blob, "format") || own(blob, "version")) {
    if (blob.format !== FORMAT) throw invalid();
    if (blob.version !== BACKUP_VERSION) throw new Error("Esta versión de la copia no es compatible con Finflow.");
    return readData(blob.data);
  }
  // A previously saved complete finflow_v2 object can be restored, too.
  return readData(blob);
}

export function makeBackup(state) {
  return JSON.stringify({ format: FORMAT, version: BACKUP_VERSION, data: readData(state) }, null, 2);
}

export function backupCounts(state) {
  return [
    ["Movimientos", state.transactions.length],
    ["Cuentas", state.accounts.length],
    ["Categorías", state.expenseCategories.length + state.incomeCategories.length],
    ["Plantillas", state.templates.length],
    ["Reservas", state.reservations.length],
    ["Transferencias", state.transfers.length],
    ["Vencimientos", state.scheduled.length],
    ["Presupuestos", state.budgets.length],
  ];
}
