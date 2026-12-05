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
export function accountSummary({ transactions, reservations = [] }, accountId = null) {
  let income = 0, expense = 0, reserved = 0;
  for (const tx of transactions) {
    if (accountId && tx.accountId !== accountId) continue;
    if (tx.type === 'income') income += cents(tx.amount);
    if (tx.type === 'expense') expense += cents(tx.amount);
  }
  for (const r of reservations) if (!accountId || r.accountId === accountId) reserved += cents(r.amount);
  return { income: income / 100, expense: expense / 100, balance: (income - expense) / 100, reserved: reserved / 100, available: (income - expense - reserved) / 100 };
}
export function loadState(storage = globalThis.localStorage) {
  let saved = {};
  try { saved = JSON.parse(storage?.getItem(STORAGE_KEY) ?? '{}') ?? {}; } catch { /* use defaults */ }
  const state = { ...DEFAULT_STATE, ...saved };
  for (const key of ['accounts', 'expenseCategories', 'incomeCategories', 'transactions', 'templates', 'reservations']) {
    state[key] = Array.isArray(state[key]) ? [...state[key]] : [...DEFAULT_STATE[key]];
  }
  for (const account of REQUIRED_ACCOUNTS) {
    if (!state.accounts.some(a => a.id === account.id)) state.accounts.push(account);
  }
  return state;
}
export function saveState(state, storage = globalThis.localStorage) {
  try { storage?.setItem(STORAGE_KEY, JSON.stringify(state)); } catch { /* app remains usable */ }
}
export function accountInUse(state, id) {
  return REQUIRED_ACCOUNTS.some(a => a.id === id) || state.transactions.some(t => t.accountId === id) || state.reservations.some(r => r.accountId === id);
}
export function categoryInUse(state, kind, name) {
  const key = categoryKey(name);
  return [...state.transactions, ...state.templates].some(item => item.type === kind && typeof item.category === 'string' && categoryKey(item.category) === key);
}
function includeCategory(state, item) {
  const field = categoryField(item.type);
  const name = cleanCategory(item.category);
  const existing = state[field].find(category => categoryKey(category) === categoryKey(name));
  return { item: { ...item, category: existing ?? name }, categories: existing ? state[field] : [...state[field], name], field };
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
      return { ...state, [field]: categories, transactions: state.transactions.map(t => t.id === item.id ? item : t) };
    }
    case 'DELETE_TX': return { ...state, transactions: state.transactions.filter(t => t.id !== payload) };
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
      return { ...state, [field]: [...new Set(categories)], transactions: state.transactions.map(rename), templates: state.templates.map(rename) };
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
    case 'TOGGLE_DARK': return { ...state, darkMode: !state.darkMode };
    case 'RESET': return { ...DEFAULT_STATE, darkMode: state.darkMode };
    default: return state;
  }
}
