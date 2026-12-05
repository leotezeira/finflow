import { useState } from "react";
import { accountSummary, formatMoney, genId, parseAmount, todayISO } from "./finance.js";
import "./MoneyPanels.css";
const dateLabel = new Intl.DateTimeFormat("es-AR", { day: "numeric", month: "short", year: "numeric" });
const cents = n => Number.isFinite(Number(n)) ? Math.round(Number(n) * 100) : 0;
const money = n => formatMoney(n / 100);
const shortDate = iso => {
  if (!iso) return "";
  const date = new Date(iso + "T12:00:00");
  return Number.isNaN(date.getTime()) ? "" : dateLabel.format(date);
};
const sum = items => items.reduce((total, item) => total + cents(item.amount), 0);
const matchesAccount = (item, accountId) => !accountId || item.accountId === accountId;
const shortTxName = t => t.description?.trim() || t.category || "Ingreso";

function Summary({ label, value, note, tone = "" }) {
  return <div className={"mp-summary " + tone}>
    <span>{label}</span><strong>{money(value)}</strong>{note && <small>{note}</small>}
  </div>;
}

export function ReservationsPanel({ state, dispatch, filterAccountId, onPayReserve }) {
  const [name, setName] = useState("");
  const [amount, setAmount] = useState("");
  const [accountChoice, setAccountChoice] = useState("");
  const [error, setError] = useState("");
  const accounts = state.accounts;
  const scoped = accounts.find(account => account.id === filterAccountId);
  const accountId = scoped?.id || accounts.find(account => account.id === accountChoice)?.id || accounts[0]?.id || "";
  const allReserves = state.reservations ?? [];
  const list = allReserves.filter(item => matchesAccount(item, scoped?.id));
  const views = new Map(accounts.map(account => [account.id, account.name]));
  const summary = accountSummary(state, scoped?.id);
  const balance = cents(summary.balance);
  const reserved = cents(summary.reserved);
  const available = cents(summary.available);
  const availableForForm = accountId ? cents(accountSummary(state, accountId).available) : 0;

  function submit(event) {
    event.preventDefault();
    const requested = cents(parseAmount(amount));
    const title = name.trim();
    if (!title) return setError("Escribí un nombre para la reserva.");
    if (!Number.isSafeInteger(requested) || requested <= 0) return setError("Ingresá un monto mayor a cero, con hasta dos decimales.");
    if (!accountId) return setError("Elegí la cuenta desde la que querés reservar.");
    if (requested > availableForForm) return setError("El monto supera lo disponible en esa cuenta.");
    dispatch({
      type: "ADD_RESERVATION",
      payload: { id: genId(), name: title, amount: requested / 100, accountId, date: todayISO() },
    });
    setName("");
    setAmount("");
    setError("");
  }

  return <section className="mp-panel" aria-labelledby="mp-reserves-title">
    <header className="mp-intro">
      <p className="mp-kicker">Dinero planificado{scoped ? " · " + scoped.name : ""}</p>
      <h1 id="mp-reserves-title">Reservas</h1>
      <p>Separá plata para un gasto futuro sin registrarlo todavía como egreso.</p>
    </header>
    <div className="mp-summaries">
      <Summary label="Saldo total" value={balance} note={scoped ? "Movimientos y transferencias" : "Ingresos menos gastos"} />
      <Summary label="Reservado" value={reserved} tone="mp-violet" note="Para gastos futuros" />
      <Summary label="Disponible" value={available} tone={available < 0 ? "mp-negative" : "mp-positive"} note="Saldo menos reservas" />
    </div>

    <form className="mp-card mp-form" onSubmit={submit}>
      <h2>Reservar dinero</h2>
      <div className="mp-fields">
        <label>Motivo
          <input value={name} onChange={e => { setName(e.target.value); setError(""); }} maxLength={80} placeholder="Ej. Alquiler del próximo mes" required />
        </label>
        <label>Monto (ARS)
          <input value={amount} onChange={e => { setAmount(e.target.value); setError(""); }} placeholder="Ej. 10000" inputMode="decimal" maxLength={16} required />
        </label>
        <label>Cuenta
          <select value={accountId} disabled={Boolean(scoped)} onChange={e => { setAccountChoice(e.target.value); setError(""); }}>
            {!accountId && <option value="">Sin cuentas</option>}
            {accounts.map(account => <option key={account.id} value={account.id}>{account.name}</option>)}
          </select>
        </label>
      </div>
      {error && <p className="mp-error" role="alert">{error}</p>}
      <div className="mp-form-foot">
        <span>Disponible en esta cuenta: <strong>{money(availableForForm)}</strong></span>
        <button className="mp-primary" disabled={!accountId} type="submit">Reservar dinero</button>
      </div>
    </form>

    <section className="mp-card" aria-label="Reservas activas">
      <div className="mp-subhead"><h2>Reservas activas</h2><span className="mp-count">{list.length}</span></div>
      {!list.length ? <p className="mp-empty">Todavía no hay reservas para mostrar.</p> : <ul className="mp-list">
        {list.map(item => <li key={item.id} className="mp-row">
          <div className="mp-record">
            <strong>{item.name}</strong>
            <small>{[views.get(item.accountId) ?? "Cuenta no disponible", shortDate(item.date)].filter(Boolean).join(" · ")}</small>
          </div>
          <span className="mp-amount">{money(cents(item.amount))}</span>
          <div className="mp-actions">
            <button className="mp-primary" type="button" aria-label={"Pagar desde reserva " + item.name}
              onClick={() => onPayReserve(item)}>Pagar</button>
            <button className="mp-secondary" type="button" aria-label={"Liberar reserva " + item.name}
              onClick={() => dispatch({ type: "RELEASE_RESERVATION", payload: item.id })}>Liberar</button>
          </div>
        </li>)}
      </ul>}
    </section>
  </section>;
}

const SCOPES = [
  { id: "personal", title: "Personal", empty: "Todavía no hay ingresos personales." },
  { id: "negocio", title: "Negocios", empty: "Todavía no hay ingresos de negocios." },
  { id: "other", title: "Otras cuentas", empty: "No hay ingresos en otras cuentas." },
];
const scopeFor = id => id === "personal" || id === "negocio" ? id : "other";

export function IncomePanel({ state, onAddIncome, onEditIncome, dispatch }) {
  const [scope, setScope] = useState("personal");
  const accounts = new Map(state.accounts.map(account => [account.id, account.name]));
  const rows = state.transactions.filter(t => t.type === "income" && scopeFor(t.accountId) === scope)
    .sort((a, b) => (b.date || "").localeCompare(a.date || ""));
  const mainTarget = scope === "personal" ? "negocio" : "personal";
  const active = SCOPES.find(item => item.id === scope);
  const others = state.accounts.filter(account => scopeFor(account.id) === "other");
  const addAccountId = scope === "other" ? others[0]?.id : scope;

  return <section className="mp-panel" aria-labelledby="mp-income-title">
    <header className="mp-intro">
      <p className="mp-kicker">Por tipo de cuenta</p>
      <h1 id="mp-income-title">Ingresos</h1>
      <p>Llevá por separado lo que entra a tus cuentas personales y de negocios.</p>
    </header>

    <div className="mp-switch" role="group" aria-label="Tipo de ingresos">
      {SCOPES.map(item => <button type="button" key={item.id} aria-pressed={item.id === scope}
        onClick={() => setScope(item.id)}>{item.title}</button>)}
    </div>

    <div className="mp-income-summary mp-card">
      <div className="mp-record">
        <span className="mp-kicker">Ingresos {scope === "personal" ? "personales" : scope === "negocio" ? "de negocios" : "en otras cuentas"}</span>
        <strong>{money(sum(rows))}</strong>
        <small>{rows.length === 1 ? "1 movimiento registrado" : rows.length + " movimientos registrados"}</small>
      </div>
      <button className="mp-primary" disabled={!addAccountId || !accounts.has(addAccountId)}
        type="button" onClick={() => onAddIncome(addAccountId)}>Agregar ingreso</button>
    </div>

    <section className="mp-card" aria-label={"Movimientos: " + active.title}>
      <div className="mp-subhead"><h2>Movimientos</h2><span className="mp-count">{rows.length}</span></div>
      {!rows.length ? <p className="mp-empty">{active.empty}</p> : <ul className="mp-list">
        {rows.map(t => <li className="mp-row" key={t.id}>
          <div className="mp-record">
            <strong>{shortTxName(t)}</strong>
            <small>{[t.description?.trim() ? t.category : "", shortDate(t.date), scope === "other" ? accounts.get(t.accountId) ?? "Cuenta no disponible" : ""].filter(Boolean).join(" · ")}</small>
          </div>
          <span className="mp-amount mp-positive-text">{money(cents(t.amount))}</span>
          <div className="mp-actions">
            <button className="mp-secondary" type="button" aria-label={"Editar ingreso " + shortTxName(t)} onClick={() => onEditIncome(t)}>Editar</button>
            {scope !== "other" && accounts.has(mainTarget) && <button className="mp-secondary" type="button"
              aria-label={"Pasar " + shortTxName(t) + " a " + accounts.get(mainTarget)}
              onClick={() => dispatch({ type: "MOVE_INCOME", payload: { id: t.id, accountId: mainTarget } })}>
              Pasar a {mainTarget === "negocio" ? "Negocios" : "Personal"}
            </button>}
          </div>
        </li>)}
      </ul>}
    </section>
  </section>;
}
