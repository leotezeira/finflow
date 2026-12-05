import { useId, useState } from 'react';
import { categoryField, formatMoney, genId, parseAmount, todayISO } from './finance.js';
import { isISODate, projectMonth } from './schedule.js';

const shortDate = new Intl.DateTimeFormat('es-AR', { day: 'numeric', month: 'short', year: 'numeric' });
const showDate = value => shortDate.format(new Date(value + 'T12:00:00'));
const styles = {
  panel: { display: 'grid', gap: 16, minWidth: 0 },
  summary: { display: 'grid', gap: 8, gridTemplateColumns: 'repeat(auto-fit, minmax(min(100%, 145px), 1fr))' },
  metric: { background: 'var(--surface)', borderRadius: 10, padding: 11, minWidth: 0 },
  label: { display: 'block', color: 'var(--muted)', fontSize: '.81rem' },
  value: { display: 'block', overflowWrap: 'anywhere', fontSize: '1.05rem', marginTop: 2 },
  form: { display: 'grid', gap: 12, marginTop: 12 },
  fields: { display: 'grid', gap: 10, gridTemplateColumns: 'repeat(auto-fit, minmax(min(100%, 165px), 1fr))' },
  field: { display: 'grid', gap: 5, fontSize: '.83rem', fontWeight: 600, minWidth: 0 },
  input: { width: '100%', minWidth: 0, maxWidth: '100%', fontSize: '16px' },
  actions: { display: 'flex', gap: 6, flexWrap: 'wrap' },
  list: { display: 'grid', gap: 8, margin: 0, padding: 0, listStyle: 'none' },
  item: { padding: 10, background: 'var(--surface)', borderRadius: 10, overflowWrap: 'anywhere', display: 'grid', gap: 7 },
  itemHead: { display: 'flex', justifyContent: 'space-between', gap: 8, flexWrap: 'wrap' },
};
const fieldStyle = { ...styles.input, flex: 'initial' };

function Metric({ label, value, tone }) {
  return <div style={styles.metric}>
    <span style={styles.label}>{label}</span>
    <strong style={{ ...styles.value, color: tone }}>{formatMoney(value)}</strong>
  </div>;
}

export function SchedulePanel({ state, dispatch, filterAccountId }) {
  const id = useId();
  const today = todayISO();
  const scoped = state.accounts.find(a => a.id === filterAccountId);
  const [formType, setFormType] = useState('expense');
  const [accountChoice, setAccountChoice] = useState('');
  const [name, setName] = useState('');
  const [amount, setAmount] = useState('');
  const [categoryChoice, setCategoryChoice] = useState('');
  const [due, setDue] = useState(today);
  const [error, setError] = useState('');
  const accountId = scoped?.id || state.accounts.find(a => a.id === accountChoice)?.id || state.accounts[0]?.id || '';
  const categories = state[categoryField(formType)] ?? [];
  const category = categories.includes(categoryChoice) ? categoryChoice : categories[0] ?? '';
  const names = new Map(state.accounts.map(a => [a.id, a.name]));
  const data = projectMonth(state, scoped?.id, today);

  function submit(event) {
    event.preventDefault();
    setError('');
    const value = parseAmount(amount);
    if (!name.trim()) return setError('Escribí qué vas a pagar o cobrar.');
    if (value === null) return setError('Ingresá un monto mayor a cero, con hasta dos decimales.');
    if (!accountId || !category) return setError('Elegí una cuenta y una categoría. Podés crearlas en Config.');
    if (!isISODate(due)) return setError('Ingresá una fecha de vencimiento válida.');
    dispatch({ type: 'ADD_SCHEDULE', payload: { id: genId(), name: name.trim(), amount: value, date: due, accountId, category, type: formType } });
    setName(''); setAmount(''); setDue(today);
  }

  function entryGroup(label, list, empty, overdue = false) {
    return <section className="ff-panel" aria-label={label}>
      <h2>{label}</h2>
      <p>{list.length ? list.length + (list.length === 1 ? ' pendiente' : ' pendientes') : empty}</p>
      {!!list.length && <ul style={styles.list}>
        {list.map(item => {
          const isExpense = item.type === 'expense';
          const mark = isExpense ? 'Registrar pago hoy' : 'Registrar cobro hoy';
          const later = item.date > data.monthEnd;
          return <li key={item.id} style={styles.item}>
            <div style={styles.itemHead}>
              <strong>{item.name}</strong>
              <strong style={{ color: isExpense ? 'var(--negative)' : 'var(--positive)' }}>
                {isExpense ? '−' : '+'}{formatMoney(item.amount)}
              </strong>
            </div>
            <span style={styles.label}>
              {overdue ? 'Venció' : 'Vence'} el {showDate(item.date)} · {names.get(item.accountId) ?? 'Cuenta anterior'} · {item.category}
              {later && ' · Fuera de la proyección de este mes'}
            </span>
            <div style={styles.actions}>
              <button className="ff-button secondary" type="button" aria-label={`${mark}: ${item.name}`}
                onClick={() => dispatch({ type: 'SETTLE_SCHEDULE', payload: { id: item.id, transactionId: genId(), date: todayISO() } })}>
                {mark}
              </button>
              <button className="ff-button secondary" type="button" aria-label={`Quitar ${item.name} de la agenda`}
                onClick={() => dispatch({ type: 'DELETE_SCHEDULE', payload: item.id })}>Quitar</button>
            </div>
          </li>;
        })}
      </ul>}
    </section>;
  }

  return <div style={styles.panel}>
    <section className="ff-panel" aria-labelledby={id}>
      <h2 id={id} style={{ fontSize: '1.5rem' }}>Este mes</h2>
      <p>{scoped?.name ?? 'Todas las cuentas'}. Proyección al {showDate(data.monthEnd)}.</p>
      <div style={styles.summary}>
        <Metric label="Saldo registrado" value={data.balance} />
        <Metric label="Disponible hoy" value={data.available} />
        <Metric label="Cobros pendientes al cierre" value={data.income} tone="var(--positive)" />
        <Metric label="Pagos pendientes al cierre" value={data.expense} tone="var(--negative)" />
        <Metric label="Saldo proyectado al cierre" value={data.projected} tone={data.projected < 0 ? 'var(--negative)' : 'var(--brand)'} />
      </div>
      <p style={{ margin: '10px 0 0' }}>El disponible de hoy ya descuenta lo reservado. La proyección parte del saldo registrado y suma o resta los vencimientos, incluidos los atrasados. No descuenta las reservas por separado, porque pueden cubrir esos mismos pagos.</p>
    </section>
    <section className="ff-panel" aria-labelledby={id+'-add'}>
      <h2 id={id+'-add'}>Agendar un pago o cobro</h2>
      <p>Se registra como movimiento cuando confirmás el pago o cobro, no al agendarlo.</p>
      <form style={styles.form} onSubmit={submit}>
        <div style={styles.fields}>
          <label style={styles.field}>Tipo de vencimiento
            <select aria-label="Tipo de vencimiento" className="ff-input" style={fieldStyle} value={formType} onChange={e => { setFormType(e.target.value); setCategoryChoice(''); }}>
              <option value="expense">Pago</option><option value="income">Cobro</option>
            </select>
          </label>
          <label style={styles.field}>Concepto
            <input className="ff-input" style={fieldStyle} value={name} onChange={e => setName(e.target.value)} placeholder="Ej.: Alquiler" maxLength={100} required />
          </label>
          <label style={styles.field}>Monto a agendar
            <input className="ff-input" style={fieldStyle} inputMode="decimal" value={amount} onChange={e => setAmount(e.target.value)} maxLength={22} required />
          </label>
          <label style={styles.field}>Vence el
            <input className="ff-input" style={fieldStyle} type="date" value={due} onChange={e => setDue(e.target.value)} required />
          </label>
          <label style={styles.field}>Cuenta del vencimiento
            <select aria-label="Cuenta del vencimiento" className="ff-input" style={fieldStyle} value={accountId} disabled={!!scoped}
              onChange={e => setAccountChoice(e.target.value)} required>
              {!accountId && <option value="">Sin cuentas</option>}
              {state.accounts.map(a => <option key={a.id} value={a.id}>{a.name}</option>)}
            </select>
          </label>
          <label style={styles.field}>Categoría del vencimiento
            <select aria-label="Categoría del vencimiento" className="ff-input" style={fieldStyle} value={category} onChange={e => setCategoryChoice(e.target.value)} required>
              {!category && <option value="">Sin categorías</option>}
              {categories.map(c => <option key={c} value={c}>{c}</option>)}
            </select>
          </label>
        </div>
        {error && <p role="alert" style={{ color: 'var(--negative)', margin: 0 }}>{error}</p>}
        <div><button className="ff-button" type="submit">Guardar vencimiento</button></div>
      </form>
    </section>
    {entryGroup('Vencidos', data.overdue, 'No tenés pagos ni cobros atrasados.', true)}
    {entryGroup('Próximos vencimientos', data.upcoming, 'No hay pagos ni cobros agendados.')}
  </div>;
}
