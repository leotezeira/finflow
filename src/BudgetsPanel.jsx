import { useId, useState } from 'react';
import { categoryKey, formatMoney, genId, parseAmount, todayISO } from './finance.js';
import { budgetUsage, isBudgetMonth, sameBudgetScope, visibleBudgets } from './budgets.js';

const inputStyle = {
  background: 'var(--surface)', color: 'var(--text)', border: '1px solid var(--border)',
  borderRadius: 10, padding: '8px 10px', minWidth: 0, width: '100%', minHeight: 42, fontSize: 16,
};
const muted = { color: 'var(--muted)', fontSize: '.85rem', margin: '6px 0 14px' };
const buttonStyle = { margin: 0, maxWidth: '100%' };
const fieldGroup = { display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(min(100%, 180px),1fr))', gap: 10 };
const field = { minWidth: 0, display: 'grid', gap: 5, fontSize: '.84rem', fontWeight: 650 };
const plainBlock = { margin: 0, minWidth: 0 };
const percent = new Intl.NumberFormat('es-AR', { style: 'percent', maximumFractionDigits: 0 });

export function BudgetsPanel({ state, dispatch, filterAccountId }) {
  const id = useId();
  const current = todayISO().slice(0, 7);
  const [month, setMonth] = useState(current);
  const [category, setCategory] = useState('');
  const [scope, setScope] = useState(null);
  const [limit, setLimit] = useState('');
  const [editing, setEditing] = useState(null);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const budgets = state.budgets ?? [];
  const accounts = new Map(state.accounts.map(a => [a.id, a.name]));
  const scopedAccount = accounts.has(filterAccountId) ? filterAccountId : null;
  const effectiveScope = scope === null ? scopedAccount || '' : scope;
  const categories = [...new Map(state.expenseCategories.map(c => [categoryKey(c), c])).values()]
    .sort((a, b) => a.localeCompare(b, 'es-AR'));
  const list = visibleBudgets(budgets, month, scopedAccount)
    .sort((a, b) => a.category.localeCompare(b.category, 'es-AR') || String(a.accountId ?? '').localeCompare(String(b.accountId ?? '')));
  const selected = budgets.find(budget => budget.id === editing);
  const editCategoryMissing = !!category && !categories.includes(category);

  function reset() {
    setCategory('');
    setScope(null);
    setLimit('');
    setEditing(null);
    setError('');
  }

  function submit(event) {
    event.preventDefault();
    setNotice('');
    const amount = parseAmount(limit);
    if (!isBudgetMonth(month)) return setError('Elegí un mes válido.');
    if (!categories.includes(category)) return setError('Elegí una categoría de gastos.');
    if (amount === null || amount <= 0) return setError('Ingresá un límite mayor a cero en pesos.');
    if (effectiveScope && !accounts.has(effectiveScope)) return setError('Elegí una cuenta disponible.');
    const budget = { id: selected?.id ?? genId(), month, category, limit: amount, accountId: effectiveScope || null };
    if (budgets.some(b => b.id !== budget.id && sameBudgetScope(b, budget))) return setError('Ya existe un presupuesto para esa categoría, ese mes y esas cuentas. Editá el que ya tenés.');
    dispatch({ type: 'UPSERT_BUDGET', payload: budget });
    reset();
    const message = selected ? 'Presupuesto actualizado.' : 'Presupuesto guardado.';
    setNotice(scopedAccount && budget.accountId && budget.accountId !== scopedAccount ? message + ' Para verlo, elegí Todas las cuentas.' : message);
  }

  function edit(budget) {
    setEditing(budget.id);
    setCategory(categories.find(c => categoryKey(c) === categoryKey(budget.category)) ?? budget.category);
    setScope(budget.accountId || '');
    setLimit(String(budget.limit).replace('.', ','));
    setError('');
    setNotice('');
    document.getElementById(id + '-amount')?.focus();
  }

  function remove(budget) {
    if (!window.confirm('¿Quitar este presupuesto? Los gastos registrados no cambian.')) return;
    dispatch({ type: 'DELETE_BUDGET', payload: budget.id });
    if (editing === budget.id) reset();
    setNotice('Presupuesto eliminado.');
  }

  return <section aria-labelledby={id + '-title'} style={{ display: 'grid', gap: 14, minWidth: 0 }}>
    <header>
      <h1 id={id + '-title'} style={{ margin: 0, fontSize: 'clamp(1.5rem, 5vw, 2.15rem)', overflowWrap: 'anywhere' }}>Presupuestos por categoría</h1>
      <p style={muted}>Poné un límite mensual y mirá cuánto te queda según los gastos que ya registraste.</p>
    </header>

    <div className="ff-panel">
      <label style={{ ...field, maxWidth: 230 }}>
        Mes del presupuesto
        <input aria-label="Mes del presupuesto" style={inputStyle} type="month" value={month} onChange={e => { setMonth(e.target.value); reset(); setNotice(''); }} />
      </label>
      {scopedAccount && <p style={{ ...muted, marginBottom: 0 }}>Mostrando {accounts.get(scopedAccount)} y los presupuestos de todas las cuentas.</p>}
    </div>
    <form className="ff-panel" onSubmit={submit} aria-label="Configurar presupuesto">
      <h2 style={{ margin: '0 0 12px' }}>{selected ? 'Editar presupuesto' : 'Nuevo presupuesto'}</h2>
      {!categories.length ? <p style={muted}>Creá una categoría de gastos en Configuración para empezar.</p> : <>
        <div style={fieldGroup}>
          <label style={field}>Categoría
            <select aria-label="Categoría del presupuesto" style={inputStyle} value={category} onChange={e => { setCategory(e.target.value); setError(''); }} required>
              <option value="">Elegí una categoría</option>
              {editCategoryMissing && <option key={category} value={category}>{category} (anterior)</option>}
              {categories.map(c => <option value={c} key={c}>{c}</option>)}
            </select>
          </label>
          <label style={field}>Aplicar a
            <select aria-label="Cuentas del presupuesto" style={inputStyle} value={effectiveScope} onChange={e => { setScope(e.target.value); setError(''); }}>
              <option value="">Todas las cuentas</option>
              {state.accounts.map(a => <option value={a.id} key={a.id}>{a.name}</option>)}
            </select>
          </label>
          <label htmlFor={id + '-amount'} style={field}>Límite mensual (ARS)
            <input id={id + '-amount'} inputMode="decimal" maxLength={18} placeholder="Ej.: 40.000" style={inputStyle} value={limit} onChange={e => { setLimit(e.target.value); setError(''); }} required />
          </label>
        </div>
        {error && <p role="alert" style={{ ...muted, color: 'var(--negative)' }}>{error}</p>}
        <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8, marginTop: 12 }}>
          <button className="ff-button" type="submit" style={buttonStyle}>{selected ? 'Actualizar presupuesto' : 'Guardar presupuesto'}</button>
          {selected && <button className="ff-button secondary" type="button" style={buttonStyle} onClick={reset}>Cancelar edición</button>}
        </div>
      </>}
      {notice && <p role="status" style={{ ...muted, marginBottom: 0 }}>{notice}</p>}
    </form>

    <section aria-label="Presupuestos del mes" style={{ display: 'grid', gap: 10 }}>
      {!list.length ? <div className="ff-panel"><p style={plainBlock}>No hay presupuestos para esta selección.</p></div> : list.map(budget => {
        const { spent, remaining, exceeded, usage, status } = budgetUsage(state.transactions, budget);
        const progressLabel = status === 'exceeded' ? 'Te pasaste por ' + formatMoney(exceeded)
          : status === 'reached' ? 'Alcanzaste el límite' : 'Te queda ' + formatMoney(remaining);
        const color = status === 'exceeded' ? 'var(--negative)' : status === 'reached' ? 'var(--brand)' : 'var(--positive)';
        return <article className="ff-panel" key={budget.id}>
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: '8px 12px', justifyContent: 'space-between', alignItems: 'start', marginBottom: 10 }}>
            <div style={plainBlock}>
              <h2 style={{ margin: 0, overflowWrap: 'anywhere' }}>{budget.category}</h2>
              <p style={{ ...muted, margin: '4px 0 0', overflowWrap: 'anywhere' }}>{budget.accountId ? accounts.get(budget.accountId) ?? 'Cuenta anterior' : 'Todas las cuentas'}</p>
            </div>
            <span style={{ color, fontSize: '.88rem', fontWeight: 750 }}>{progressLabel}</span>
          </div>
          <progress value={Math.min(usage, 1)} max={1} aria-label={'Uso del presupuesto: ' + budget.category}
            aria-valuetext={percent.format(usage) + ' del límite. ' + progressLabel}
            style={{ accentColor: color, display: 'block', height: 14, width: '100%', margin: '0 0 8px' }} />
          <p style={{ ...muted, margin: '0 0 12px' }}><strong style={{ color: 'var(--text)' }}>{formatMoney(spent)}</strong> gastados de {formatMoney(budget.limit)} · {percent.format(usage)}</p>
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6 }}>
            <button className="ff-button secondary" type="button" aria-label={'Editar presupuesto de ' + budget.category} onClick={() => edit(budget)}>Editar</button>
            <button className="ff-button secondary" type="button" aria-label={'Quitar presupuesto de ' + budget.category} onClick={() => remove(budget)}>Quitar</button>
          </div>
        </article>;
      })}
    </section>
  </section>;
}
