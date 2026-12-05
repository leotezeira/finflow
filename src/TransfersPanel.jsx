import { useId, useState } from "react";
import { accountSummary, formatMoney, genId, parseAmount, todayISO } from "./finance.js";
import "./TransfersPanel.css";

const formatDate = new Intl.DateTimeFormat("es-AR", {
  dateStyle: "medium",
  timeZone: "UTC",
});

function validDate(value) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const date = new Date(value + "T00:00:00Z");
  return Number.isFinite(date.getTime()) && date.toISOString().slice(0, 10) === value;
}

function displayDate(date) {
  return validDate(date) ? formatDate.format(new Date(date + "T00:00:00Z")) : date;
}

export function TransfersPanel({ state, dispatch, filterAccountId }) {
  const fieldId = useId();
  const [fromChoice, setFromChoice] = useState("");
  const [toChoice, setToChoice] = useState("");
  const [rawAmount, setRawAmount] = useState("");
  const [date, setDate] = useState(todayISO);
  const [description, setDescription] = useState("");
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [deleteId, setDeleteId] = useState(null);

  const accounts = new Map(state.accounts.map(account => [account.id, account]));
  const scope = accounts.get(filterAccountId);
  const fromAccountId = accounts.has(fromChoice) ? fromChoice : scope?.id ?? state.accounts[0]?.id ?? "";
  const toAccountId = accounts.has(toChoice) && toChoice !== fromAccountId ? toChoice : "";
  const available = fromAccountId ? accountSummary(state, fromAccountId).available : 0;
  const transfers = (state.transfers ?? [])
    .filter(item => !scope || item.fromAccountId === scope.id || item.toAccountId === scope.id)
    .sort((a, b) => (b.date ?? "").localeCompare(a.date ?? ""));
  const pendingDelete = transfers.find(transfer => transfer.id === deleteId);
  const nameOf = accountId => accounts.get(accountId)?.name ?? "Cuenta anterior";

  function change(setter, value) {
    setter(value);
    setError("");
    setNotice("");
  }

  function submit(event) {
    event.preventDefault();
    setNotice("");
    const amount = parseAmount(rawAmount);
    if (!accounts.has(fromAccountId)) return setError("Elegí la cuenta de origen.");
    if (!accounts.has(toAccountId) || toAccountId === fromAccountId) return setError("Elegí una cuenta de destino distinta.");
    if (amount === null) return setError("Ingresá un monto mayor a cero, con hasta dos decimales.");
    if (amount > available) return setError("El monto supera lo disponible en la cuenta de origen.");
    if (!validDate(date) || date > todayISO()) return setError("Ingresá una fecha válida que no sea futura.");

    dispatch({
      type: "ADD_TRANSFER",
      payload: {
        id: genId(),
        fromAccountId,
        toAccountId,
        amount,
        date,
        description: description.trim(),
      },
    });
    setRawAmount("");
    setDescription("");
    setError("");
    setNotice(scope && scope.id !== fromAccountId && scope.id !== toAccountId
      ? "Transferencia registrada. Elegí «Todas las cuentas» para verla en la lista."
      : "Transferencia registrada.");
  }

  function confirmDelete() {
    if (!pendingDelete) return;
    dispatch({ type: "DELETE_TRANSFER", payload: pendingDelete.id });
    setDeleteId(null);
    setNotice("Transferencia quitada del registro.");
  }

  return (
    <section className="ff-transfers" aria-labelledby={fieldId + "-title"}>
      <header>
        <p className="ff-transfer-kicker">{scope ? "Cuenta: " + scope.name : "Entre tus cuentas"}</p>
        <h2 id={fieldId + "-title"}>Transferencias</h2>
        <p>Registrá plata que ya pasaste de una cuenta a otra. No mueve dinero real ni se suma como ingreso o gasto.</p>
      </header>

      <form className="ff-panel ff-transfer-form" aria-label="Registrar transferencia" onSubmit={submit}>
        <div className="ff-transfer-grid">
          <label>Cuenta de origen
            <select aria-label="Cuenta de origen" className="ff-input" value={fromAccountId} onChange={event => {
              change(setFromChoice, event.target.value);
              if (event.target.value === toChoice) setToChoice("");
            }}>
              {!state.accounts.length && <option value="">Sin cuentas</option>}
              {state.accounts.map(account => <option key={account.id} value={account.id}>{account.name}</option>)}
            </select>
          </label>
          <label>Cuenta de destino
            <select aria-label="Cuenta de destino" className="ff-input" value={toAccountId} onChange={event => change(setToChoice, event.target.value)}>
              <option value="">Elegí una cuenta</option>
              {state.accounts.filter(account => account.id !== fromAccountId)
                .map(account => <option key={account.id} value={account.id}>{account.name}</option>)}
            </select>
          </label>
          <label>Monto (ARS)
            <input className="ff-input" inputMode="decimal" maxLength={20} value={rawAmount}
              onChange={event => change(setRawAmount, event.target.value)} placeholder="Ej. 25.000" required />
          </label>
          <label>Fecha
            <input className="ff-input" type="date" value={date} max={todayISO()}
              onChange={event => change(setDate, event.target.value)} required />
          </label>
          <label className="ff-transfer-wide">Detalle (opcional)
            <input className="ff-input" value={description} maxLength={120}
              onChange={event => change(setDescription, event.target.value)} placeholder="Ej. Retiro del negocio" />
          </label>
        </div>
        <div className="ff-transfer-actions">
          <span>Disponible en origen: <strong>{formatMoney(available)}</strong></span>
          <button type="submit" className="ff-button" disabled={state.accounts.length < 2}>Registrar transferencia</button>
        </div>
        {error && <span className="ff-transfer-error" role="alert">{error}</span>}
        {notice && <span className="ff-transfer-notice" role="status">{notice}</span>}
      </form>

      <section className="ff-panel ff-transfer-history" aria-labelledby={fieldId + "-history"}>
        <h3 id={fieldId + "-history"}>Transferencias registradas{scope ? " de esta cuenta" : ""}</h3>
        {!transfers.length ? <p>Todavía no hay transferencias para mostrar.</p> :
          <ul>
            {transfers.map(item => (
              <li key={item.id}>
                <div className="ff-transfer-detail">
                  <strong>{nameOf(item.fromAccountId)} → {nameOf(item.toAccountId)}</strong>
                  <time dateTime={item.date}>{displayDate(item.date)}</time>
                  {item.description && <span>{item.description}</span>}
                </div>
                <strong className="ff-transfer-amount">{formatMoney(item.amount)}</strong>
                <div className="ff-transfer-row-action">
                  {deleteId !== item.id
                    ? <button type="button" className="ff-button secondary" aria-label={"Quitar transferencia de " + nameOf(item.fromAccountId) + " a " + nameOf(item.toAccountId)} onClick={() => { setDeleteId(item.id); setNotice(""); }}>Quitar</button>
                    : <div className="ff-transfer-confirm" role="group" aria-label="Confirmar eliminación de transferencia">
                        <span>¿Quitar este registro? Se revertirá el efecto en ambas cuentas, sin mover plata real.</span>
                        <div>
                          <button type="button" className="ff-button secondary" onClick={() => setDeleteId(null)}>Cancelar</button>
                          <button type="button" className="ff-button" onClick={confirmDelete}>Confirmar</button>
                        </div>
                      </div>}
                </div>
              </li>
            ))}
          </ul>}
      </section>
    </section>
  );
}
