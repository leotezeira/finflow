export const STORAGE_KEY = 'finflow_v2';
const REQUIRED_ACCOUNTS = [
  { id: 'personal', name: 'Personal', color: '#7c6af7' },
  { id: 'negocio', name: 'Negocio', color: '#00c896' },
];
const DEFAULT_STATE = {
  darkMode: true,
  accounts: [...REQUIRED_ACCOUNTS, { id: 'trading', name: 'Trading', color: '#f7b731' }],
  expenseCategories: ['Comida', 'Transporte', 'Salud', 'Entretenimiento', 'Servicios', 'Educación', 'Otros'],
  incomeCategories: ['Ventas', 'Trading', 'Freelance', 'Salario', 'Inversiones', 'Otros'],
  transactions: [], templates: [], reservations: [],
  reservePayments: [], scheduled: [], transfers: [], budgets: [],
};
export const genId = () => globalThis.crypto?.randomUUID?.() ?? `${Date.now()}-${Math.random().toString(36).slice(2, 11)}`;
export function todayISO() {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}
const ars = new Intl.NumberFormat('es-AR', { style: 'currency', currency: 'ARS', minimumFractionDigits: 0, maximumFractionDigits: 2 });
export const formatMoney = n => ars.format(n ?? 0);
const cents = value => Number.isFinite(value) ? Math.round((value + Number.EPSILON) * 100) : 0;
export function parseAmount(input) {
  let raw = String(input ?? '').trim();
  if (/^\d{1,3}(\.\d{3})+(,\d{1,2})?$/.test(raw)) raw = raw.replace(/\./g, '').replace(',', '.');
  else if (/^\d+,\d{1,2}$/.test(raw)) raw = raw.replace(',', '.');
  if (!/^\d+(\.\d{1,2})?$/.test(raw)) return null;
  const value = Number(raw);
  return value > 0 && Number.isSafeInteger(cents(value)) ? cents(value) / 100 : null;
}
export const cleanCategory = (value = '') => String(value ?? '').normalize('NFC').trim().replace(/\s+/g, ' ');
export const categoryKey = (value = '') => cleanCategory(value).toLocaleLowerCase('es-AR');
export const categoryField = type => type === 'income' ? 'incomeCategories' : 'expenseCategories';
export function accountSummary({ transactions, reservations = [], transfers = [] }, accountId = null) {
  let income = 0, expense = 0, reserved = 0;
  for (const tx of transactions) {
    if (accountId && tx.accountId !== accountId) continue;
    if (tx.type === 'income') income += cents(tx.amount);
    if (tx.type === 'expense') expense += cents(tx.amount);
  }
  for (const r of reservations) if (!accountId || r.accountId === accountId) reserved += cents(r.amount);
  let movement = 0;
  if (accountId) {
    for (const t of transfers) {
      if (t.fromAccountId === accountId) movement -= cents(t.amount);
      if (t.toAccountId === accountId) movement += cents(t.amount);
    }
  }
  const balance = income - expense + movement;
  return { income: income / 100, expense: expense / 100, balance: balance / 100, reserved: reserved / 100, available: (balance - reserved) / 100 };
}
export function normalizeState(saved = {}) {
  const state = { ...DEFAULT_STATE, ...saved };
  for (const key of Object.keys(DEFAULT_STATE)) {
    if (Array.isArray(DEFAULT_STATE[key])) {
      state[key] = Array.isArray(state[key]) ? [...state[key]] : [...DEFAULT_STATE[key]];
    }
  }
  for (const account of REQUIRED_ACCOUNTS) {
    if (!state.accounts.some(a => a?.id === account.id)) state.accounts.push(account);
  }
  return state;
}
export function loadState(storage) {
  try {
    const source = storage ?? globalThis.localStorage;
    return normalizeState(JSON.parse(source?.getItem(STORAGE_KEY) ?? '{}') ?? {});
  } catch { return normalizeState(); }
}
export function saveState(state, storage) {
  try {
    const target = storage ?? globalThis.localStorage;
    if (!target) return false;
    target.setItem(STORAGE_KEY, JSON.stringify(state));
    return true;
  } catch { return false; }
}
const hasAccount = (state, id) => state.accounts.some(a => a.id === id);
const activeSchedule = entry => !entry.settledTransactionId;
function validDate(value) {
  if (typeof value !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const date = new Date(value + 'T12:00:00Z');
  return Number.isFinite(date.getTime()) && date.toISOString().slice(0, 10) === value;
}
function validMoney(value) {
  return Number.isFinite(value) && cents(value) > 0 && Number.isSafeInteger(cents(value));
}
export function accountInUse(state, id) {
  return REQUIRED_ACCOUNTS.some(a => a.id === id)
    || state.transactions.some(t => t.accountId === id)
    || state.reservations.some(r => r.accountId === id)
    || state.transfers.some(t => t.fromAccountId === id || t.toAccountId === id)
    || state.scheduled.some(p => p.accountId === id)
    || state.budgets.some(b => b.accountId === id)
    || state.reservePayments.some(p => p.reservation.accountId === id);
}
export function categoryInUse(state, kind, name) {
  const key = categoryKey(name);
  return [...state.transactions, ...state.templates, ...state.scheduled].some(item => item.type === kind && categoryKey(item.category) === key)
    || (kind === 'expense' && state.budgets.some(b => categoryKey(b.category) === key));
}
function includeCategory(state, item) {
  const field = categoryField(item.type);
  const name = cleanCategory(item.category);
  const existing = state[field].find(category => categoryKey(category) === categoryKey(name));
  return { item: { ...item, category: existing ?? name }, categories: existing ? state[field] : [...state[field], name], field };
}
function putBackReservedAmount(state, reservation, unusedCents) {
  if (unusedCents <= 0) return state.reservations;
  if (!state.reservations.some(r => r.id === reservation.id)) {
    return [{ ...reservation, amount: unusedCents / 100 }, ...state.reservations];
  }
  return state.reservations.map(r => r.id === reservation.id
    ? { ...r, amount: (cents(r.amount) + unusedCents) / 100 }
    : r);
}

function adjustPaidReserve(state, previous, replacement) {
  const link = state.reservePayments.find(p => p.transactionId === previous.id);
  if (!link) return state;
  const applied = cents(link.reservation.amount);
  const stillApplied = replacement?.type === 'expense' && replacement.accountId === link.reservation.accountId
    ? Math.min(cents(replacement.amount), applied)
    : 0;
  if (stillApplied === applied) return state;
  const reservePayments = stillApplied > 0
    ? state.reservePayments.map(p => p === link
      ? { ...p, reservation: { ...p.reservation, amount: stillApplied / 100 } } : p)
    : state.reservePayments.filter(p => p !== link);
  return { ...state, reservePayments, reservations: putBackReservedAmount(state, link.reservation, applied - stillApplied) };
}
export function reducer(state, action) {
  const { type, payload } = action;
  switch (type) {
    case 'ADD_TX':
    case 'UPDATE_TX':
    case 'ADD_TEMPLATE': {
      const { item, categories, field } = includeCategory(state, payload);
      if (!item.category) return state;
      if (type === 'ADD_TEMPLATE') return { ...state, [field]: categories, templates: [item, ...state.templates] };
      if (type === 'ADD_TX') return { ...state, [field]: categories, transactions: [item, ...state.transactions] };
      const previous = state.transactions.find(t => t.id === item.id);
      if (!previous || !validMoney(item.amount)) return state;
      const adjusted = adjustPaidReserve(state, previous, item);
      return { ...adjusted, [field]: categories, transactions: state.transactions.map(t => t.id === item.id ? item : t) };
    }
    case 'DELETE_TX': {
      const previous = state.transactions.find(t => t.id === payload);
      if (!previous) return state;
      const adjusted = adjustPaidReserve(state, previous, null);
      return { ...adjusted,
        transactions: state.transactions.filter(t => t.id !== payload),
        scheduled: state.scheduled.map(p => {
          if (p.settledTransactionId !== payload) return p;
          const { settledTransactionId: _removedLink, ...pending } = p;
          return pending;
        }),
      };
    }
    case 'DELETE_TEMPLATE': return { ...state, templates: state.templates.filter(t => t.id !== payload) };
    case 'ADD_CAT': {
      const { item, categories, field } = includeCategory(state, { type: payload.kind, category: payload.name });
      return item.category && categories !== state[field] ? { ...state, [field]: categories } : state;
    }
    case 'RENAME_CAT': {
      const { kind, previous } = payload;
      const name = cleanCategory(payload.name);
      const field = categoryField(kind);
      const oldKey = categoryKey(previous);
      const newKey = categoryKey(name);
      if (!name || !state[field].includes(previous) || state[field].some(c => categoryKey(c) !== oldKey && categoryKey(c) === newKey)) return state;
      const rename = item => item.type === kind && typeof item.category === 'string' && categoryKey(item.category) === oldKey ? { ...item, category: name } : item;
      const categories = state[field].map(c => categoryKey(c) === oldKey ? name : c);
      return { ...state, [field]: [...new Set(categories)], transactions: state.transactions.map(rename), templates: state.templates.map(rename), scheduled: state.scheduled.map(rename),
        budgets: kind === 'expense' ? state.budgets.map(b => categoryKey(b.category) === oldKey ? { ...b, category: name } : b) : state.budgets,
      };
    }
    case 'DEL_CAT': {
      const { kind, name } = payload;
      if (categoryInUse(state, kind, name)) return state;
      const field = categoryField(kind);
      return { ...state, [field]: state[field].filter(c => c !== name) };
    }
    case 'ADD_ACCOUNT': return { ...state, accounts: [...state.accounts, payload] };
    case 'DEL_ACCOUNT': return accountInUse(state, payload) ? state : { ...state, accounts: state.accounts.filter(a => a.id !== payload) };
    case 'ADD_RESERVATION': {
      const { name, accountId, amount } = payload;
      if (!state.accounts.some(a => a.id === accountId) || !name?.trim() || !Number.isFinite(amount) || cents(amount) <= 0 || cents(amount) > cents(accountSummary(state, accountId).available)) return state;
      return { ...state, reservations: [{ ...payload, amount: cents(amount) / 100 }, ...state.reservations] };
    }
    case 'RELEASE_RESERVATION': return { ...state, reservations: state.reservations.filter(r => r.id !== payload) };
    case 'MOVE_INCOME': {
      if (!state.accounts.some(a => a.id === payload.accountId)) return state;
      const income = state.transactions.find(t => t.id === payload.id && t.type === 'income');
      if (!income || income.accountId === payload.accountId) return state;
      return { ...state, transactions: state.transactions.map(t => t.id === income.id ? { ...t, accountId: payload.accountId } : t) };
    }
    case 'PAY_RESERVATION': {
      const { reservationId, transaction } = payload;
      const reservation = state.reservations.find(r => r.id === reservationId);
      if (!reservation || !transaction?.id || state.transactions.some(t => t.id === transaction.id)
          || !validMoney(transaction.amount) || !validDate(transaction.date) || transaction.date > todayISO()
          || cents(transaction.amount) > cents(reservation.amount)) return state;
      const { item, categories, field } = includeCategory(state, { ...transaction, type: 'expense', accountId: reservation.accountId, amount: cents(transaction.amount) / 100 });
      if (!item.category) return state;
      const remaining = cents(reservation.amount) - cents(item.amount);
      const reservations = remaining > 0
        ? state.reservations.map(r => r === reservation ? { ...r, amount: remaining / 100 } : r)
        : state.reservations.filter(r => r !== reservation);
      return { ...state, [field]: categories, transactions: [item, ...state.transactions], reservations,
        reservePayments: [{ transactionId: item.id, reservation: { ...reservation, amount: item.amount } }, ...state.reservePayments],
      };
    }
    case 'ADD_TRANSFER': {
      const { id, fromAccountId, toAccountId, date, amount } = payload;
      if (!id || state.transfers.some(t => t.id === id) || fromAccountId === toAccountId
          || !hasAccount(state, fromAccountId) || !hasAccount(state, toAccountId)
          || !validDate(date) || date > todayISO() || !validMoney(amount)
          || cents(amount) > cents(accountSummary(state, fromAccountId).available)) return state;
      return { ...state, transfers: [{ ...payload, amount: cents(amount) / 100 }, ...state.transfers] };
    }
    case 'DELETE_TRANSFER': return { ...state, transfers: state.transfers.filter(t => t.id !== payload) };
    case 'ADD_SCHEDULE': {
      const { id, name, type: entryType, date, amount, accountId } = payload;
      if (!id || state.scheduled.some(p => p.id === id) || !name?.trim() || !['income','expense'].includes(entryType)
          || !validDate(date) || !validMoney(amount) || !hasAccount(state, accountId)) return state;
      const { item, categories, field } = includeCategory(state, { id, name: name.trim(), type: entryType, date, accountId, amount: cents(amount) / 100, category: payload.category });
      if (!item.category) return state;
      return { ...state, [field]: categories, scheduled: [item, ...state.scheduled] };
    }
    case 'DELETE_SCHEDULE': return { ...state, scheduled: state.scheduled.filter(p => p.id !== payload) };
    case 'SETTLE_SCHEDULE': {
      const { id, transactionId, date } = payload;
      const plan = state.scheduled.find(p => p.id === id && activeSchedule(p));
      if (!plan || !transactionId || state.transactions.some(t => t.id === transactionId)
          || !validDate(date) || date > todayISO() || !hasAccount(state, plan.accountId)) return state;
      const next = reducer(state, { type: 'ADD_TX', payload: { id: transactionId, type: plan.type, amount: plan.amount,
        category: plan.category, description: plan.name, accountId: plan.accountId, date } });
      if (next === state) return state;
      return { ...next, scheduled: state.scheduled.map(p => p === plan ? { ...p, settledTransactionId: transactionId } : p) };
    }
    case 'UPSERT_BUDGET': {
      const { id, month, limit } = payload;
      const accountId = payload.accountId || null;
      const category = state.expenseCategories.find(c => categoryKey(c) === categoryKey(payload.category));
      if (!id || !/^\d{4}-(0[1-9]|1[0-2])$/.test(month) || !validMoney(limit)
          || !category || (accountId && !hasAccount(state, accountId))
          || state.budgets.some(b => b.id !== id && b.month === month && categoryKey(b.category) === categoryKey(category) && (b.accountId || null) === accountId)) return state;
      const budget = { id, month, category, limit: cents(limit) / 100, accountId };
      const budgets = state.budgets.some(b => b.id === id)
        ? state.budgets.map(b => b.id === id ? budget : b)
        : [budget, ...state.budgets];
      return { ...state, budgets };
    }
    case 'DELETE_BUDGET': return { ...state, budgets: state.budgets.filter(b => b.id !== payload) };
    case 'RESTORE_BACKUP': return normalizeState(payload);
    case 'TOGGLE_DARK': return { ...state, darkMode: !state.darkMode };
    case 'RESET': return { ...DEFAULT_STATE, darkMode: state.darkMode };
    default: return state;
  }
}
