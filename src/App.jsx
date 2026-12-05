import { useReducer, useState, useEffect, useMemo, useId } from "react";
import Dashboard from "./Dashboard.jsx";
import CategorySettings from "./CategorySettings.jsx";
import BackupPanel from "./BackupPanel.jsx";
import { SchedulePanel } from "./SchedulePanel.jsx";
import { BudgetsPanel } from "./BudgetsPanel.jsx";
import { TransfersPanel } from "./TransfersPanel.jsx";
import { IncomePanel, ReservationsPanel } from "./MoneyPanels.jsx";
import { accountInUse, accountSummary, categoryField, categoryKey, cleanCategory, formatMoney as fmtCurrency, genId, loadState, normalizeState, parseAmount, reducer, saveState, todayISO } from "./finance.js";
import "./App.css";

const PALETTE = {
  income: { solid: "#007d70", light: "rgba(0,165,145,0.12)", text: "var(--positive)" },
  expense: { solid: "#b52f54", light: "rgba(255,77,109,0.12)", text: "var(--negative)" },
  accent: "#6955de",
  accentLight: "rgba(124,106,247,0.15)",
};

const ICON_PATHS = {
  plus:     "M12 5v14M5 12h14",
  minus:    "M5 12h14",
  x:        "M18 6 6 18M6 6l12 12",
  edit:     "M11 4H4a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-7M18.5 2.5a2.12 2.12 0 0 1 3 3L12 15l-4 1 1-4z",
  trash:    "M3 6h18M8 6V4h8v2M19 6l-1 14a2 2 0 0 1-2 2H8a2 2 0 0 1-2-2L5 6M10 11v6M14 11v6",
  chart:    "M18 20V10M12 20V4M6 20v-6",
  list:     "M8 6h13M8 12h13M8 18h13M3 6h.01M3 12h.01M3 18h.01",
  tag:      "M20.59 13.41l-7.17 7.17a2 2 0 0 1-2.83 0L2 12V2h10l8.59 8.59a2 2 0 0 1 0 2.82zM7 7h.01",
  repeat:   "M17 1l4 4-4 4M3 11V9a4 4 0 0 1 4-4h14M7 23l-4-4 4-4M21 13v2a4 4 0 0 1-4 4H3",
  calendar: "M3 5h18v16H3zM7 2v6M17 2v6M3 10h18M8 14h3m3 0h2m-8 3h3",
  reserve: "M3 7h18v14H3zM2 3h20v4H2zM10 11h4",
  wallet:   "M21 12V7H5a2 2 0 0 1 0-4h14v4M3 5v14a2 2 0 0 0 2 2h16v-5M18 12a2 2 0 0 0 0 4h4v-4z",
  moon:     "M21 12.79A9 9 0 1 1 11.21 3 7 7 0 0 0 21 12.79z",
  sun:      "M12 1v2M12 21v2M4.22 4.22l1.42 1.42M18.36 18.36l1.42 1.42M1 12h2M21 12h2M4.22 19.78l1.42-1.42M18.36 5.64l1.42-1.42M12 5a7 7 0 1 0 0 14A7 7 0 0 0 12 5z",
  download: "M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4M7 10l5 5 5-5M12 15V3",
  zap:      "M13 2 3 14h9l-1 8 10-12h-9l1-8z",
  check:    "M20 6 9 17l-5-5",
  settings: "M12 15a3 3 0 1 0 0-6 3 3 0 0 0 0 6zM19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 1 1-2.83 2.83l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 0 1-4 0v-.09A1.65 1.65 0 0 0 9 19.4a1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 1 1-2.83-2.83l.06-.06A1.65 1.65 0 0 0 4.68 15a1.65 1.65 0 0 0-1.51-1H3a2 2 0 0 1 0-4h.09A1.65 1.65 0 0 0 4.6 9a1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 1 1 2.83-2.83l.06.06A1.65 1.65 0 0 0 9 4.68a1.65 1.65 0 0 0 1-1.51V3a2 2 0 0 1 4 0v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 1 1 2.83 2.83l-.06.06A1.65 1.65 0 0 0 19.4 9a1.65 1.65 0 0 0 1.51 1H21a2 2 0 0 1 0 4h-.09a1.65 1.65 0 0 0-1.51 1z",
};

function Ic({ n, size = 20, style = {} }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none"
      stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round"
      aria-hidden="true" style={style}>
      <path d={ICON_PATHS[n]} />
    </svg>
  );
}

/* ═══════════════════════════════════════════════
   MODAL
═══════════════════════════════════════════════ */

function Modal({ open, onClose, title, children }) {
  const titleId = useId();
  useEffect(() => {
    if (!open) return;
    const previous = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => { document.body.style.overflow = previous; };
  }, [open]);

  if (!open) return null;

  return (
    <div style={{
      position:"fixed", inset:0, zIndex:200,
      display:"flex", alignItems:"flex-end", justifyContent:"center",
      background:"rgba(0,0,0,0.7)", backdropFilter:"blur(6px)",
    }} onClick={e => e.currentTarget === e.target && onClose()}>
      <div role="dialog" aria-modal="true" aria-labelledby={titleId} onKeyDown={e => { if (e.key === "Escape") onClose(); }} style={{
        position:"relative", width:"100%", maxWidth:480,
        background:"var(--card)", borderRadius:"24px 24px 0 0",
        border:"1px solid var(--border)", maxHeight:"92vh", overflowY:"auto",
        boxShadow:"0 -8px 40px rgba(0,0,0,0.4)",
      }}>
        {/* Handle bar */}
        <div style={{ display:"flex", justifyContent:"center", paddingTop:12 }}>
          <div style={{ width:40, height:4, borderRadius:2, background:"var(--border)" }}/>
        </div>
        {/* Header */}
        <div style={{
          display:"flex", alignItems:"center", justifyContent:"space-between",
          padding:"12px 20px 16px", position:"sticky", top:0,
          background:"var(--card)", zIndex:10,
          borderBottom:"1px solid var(--border)",
        }}>
          <span id={titleId} style={{ fontWeight:800, fontSize:17, color:"var(--text)" }}>{title}</span>
          <button aria-label="Cerrar" onClick={onClose} style={{
            padding:6, borderRadius:10, border:"none", cursor:"pointer",
            background:"var(--surface)", color:"var(--muted)", display:"flex",
          }}>
            <Ic n="x" size={16}/>
          </button>
        </div>
        <div style={{ padding:"20px 20px 32px" }}>{children}</div>
      </div>
    </div>
  );
}

/* ═══════════════════════════════════════════════
   TRANSACTION FORM  (the critical fixed part)
═══════════════════════════════════════════════ */

function TransactionForm({ initialType = "expense", state, dispatch, onClose, editing = null, preferredAccountId = null, lockType = false, reservation = null }) {
  const [type, setType]       = useState(editing?.type ?? initialType);
  const [amount, setAmount]   = useState(editing?.amount != null ? String(editing.amount) : "");
  const [cat, setCat]         = useState(editing?.category ?? "");
  const [desc, setDesc]       = useState(editing?.description ?? reservation?.name ?? "");
  const [date, setDate]       = useState(editing?.date ?? todayISO());
  const [accId, setAccId]     = useState(editing?.accountId ?? reservation?.accountId ?? preferredAccountId ?? (type === "income" ? "personal" : state.accounts[0]?.id) ?? "");
  const [error, setError]     = useState("");

  const id = useId();
  const cats = [...new Set(state[categoryField(type)])];
  if (editing?.type === type && editing.category && !cats.includes(editing.category)) cats.push(editing.category);
  const C = PALETTE[type];

  // Reset category when type changes (to avoid stale category from other type)
  const handleTypeChange = (t) => {
    setType(t);
    setCat("");
    setError("");
  };

  const handleSubmit = (e) => {
    e.preventDefault();
    const parsedAmount = parseAmount(amount);
    if (parsedAmount === null) {
      setError("Ingresá un monto válido mayor a 0");
      return;
    }
    if (!cat.trim()) {
      setError("Seleccioná o escribí una categoría");
      return;
    }
    if (!date) {
      setError("Seleccioná una fecha");
      return;
    }

    if (reservation && parsedAmount > reservation.amount) {
      setError("El monto supera lo que queda reservado.");
      return;
    }
    if (reservation && date > todayISO()) {
      setError("Para registrar un pago, usá la fecha de hoy o una anterior.");
      return;
    }

    const tx = {
      id:          editing?.id ?? genId(),
      type,
      amount:      parsedAmount,
      category:    cleanCategory(cat),
      description: desc.trim(),
      date,
      accountId:   accId,
    };

    dispatch(reservation
      ? { type: "PAY_RESERVATION", payload: { reservationId: reservation.id, transaction: tx } }
      : { type: editing ? "UPDATE_TX" : "ADD_TX", payload: tx });
    onClose();
  };

  const inputStyle = {
    width:"100%", padding:"11px 14px",
    background:"var(--surface)", border:"1.5px solid var(--border)",
    borderRadius:12, color:"var(--text)", fontSize:14,
    fontFamily:"inherit", outline:"none", boxSizing:"border-box",
  };

  const labelStyle = {
    display:"block", fontSize:11, fontWeight:700, letterSpacing:"0.08em",
    textTransform:"uppercase", color:"var(--muted)", marginBottom:8,
  };

  return (
    <form onSubmit={handleSubmit} style={{ display:"flex", flexDirection:"column", gap:18 }}>

      {reservation && <div className="ff-reserve-payment-note">
        <strong>{reservation.name}</strong>
        <span>Quedan {fmtCurrency(reservation.amount)} reservados. Solo se descontará lo que registres como gasto.</span>
      </div>}
      {!lockType && !reservation && <div style={{ display:"flex", borderRadius:14, overflow:"hidden", border:"1.5px solid var(--border)", padding:4, gap:4, background:"var(--surface)" }}>
        {[
          { key:"expense", label:"Gasto",   bg:PALETTE.expense.solid, bgLight:PALETTE.expense.light },
          { key:"income",  label:"Ingreso", bg:PALETTE.income.solid,  bgLight:PALETTE.income.light  },
        ].map(({ key, label, bg }) => (
          <button key={key} type="button" onClick={() => handleTypeChange(key)} style={{
            flex:1, padding:"10px 0", borderRadius:10, border:"none", cursor:"pointer",
            fontWeight:800, fontSize:14, fontFamily:"inherit", transition:"all 0.2s",
            background: type === key ? bg : "transparent",
            color: type === key ? "#fff" : "var(--muted)",
            boxShadow: type === key ? `0 4px 16px ${bg}55` : "none",
          }}>
            {label}
          </button>
        ))}
      </div>}

      {/* Amount */}
      <div>
        <label htmlFor={`${id}-amount`} style={labelStyle}>Monto</label>
        <div style={{ position:"relative" }}>
          <span style={{
            position:"absolute", left:14, top:"50%", transform:"translateY(-50%)",
            color:C.text, fontWeight:800, fontSize:18, pointerEvents:"none",
          }}>$</span>
          <input
            id={`${id}-amount`} type="text" inputMode="decimal" value={amount}
            onChange={e => { setAmount(e.target.value); setError(""); }}
            placeholder="0"
            style={{ ...inputStyle, paddingLeft:30, fontSize:22, "--ff-mobile-field-size":"22px", fontWeight:800, color:C.text }}
          />
        </div>
      </div>

      {/* Category chips */}
      <div>
        <label htmlFor={`${id}-category`} style={labelStyle}>Categoría</label>
        <div style={{ display:"flex", flexWrap:"wrap", gap:8, marginBottom:10 }}>
          {cats.map(c => {
            const selected = categoryKey(cat) === categoryKey(c);
            return (
              <button key={c} type="button" aria-pressed={selected} onClick={() => { setCat(c); setError(""); }} style={{
                padding:"6px 14px", borderRadius:20, border:`1.5px solid ${selected ? C.solid : "var(--border)"}`,
                background: selected ? C.light : "var(--surface)",
                color: selected ? C.text : "var(--muted)",
                fontWeight: selected ? 700 : 500, fontSize:13,
                cursor:"pointer", fontFamily:"inherit", transition:"all 0.15s",
              }}>
                {c}
              </button>
            );
          })}
        </div>
        <input
          id={`${id}-category`}
          value={cat}
          onChange={e => { setCat(e.target.value); setError(""); }}
          placeholder="Elegí una o escribí una nueva…" maxLength={60}
          style={{ ...inputStyle, fontSize:13 }}
        />
      </div>

      {/* Description */}
      <div>
        <label htmlFor={`${id}-desc`} style={labelStyle}>Descripción <span style={{ textTransform:"none", fontWeight:400 }}>(opcional)</span></label>
        <input id={`${id}-desc`} value={desc} onChange={e => setDesc(e.target.value)}
          placeholder="Ej: Almuerzo con cliente…" style={inputStyle}/>
      </div>

      {/* Date */}
      <div>
        <label htmlFor={`${id}-date`} style={labelStyle}>Fecha</label>
        <input id={`${id}-date`} type="date" max={reservation ? todayISO() : undefined} value={date} onChange={e => setDate(e.target.value)}
          style={inputStyle} required/>
      </div>

      {/* Account */}
      <div>
        <label htmlFor={`${id}-account`} style={labelStyle}>Cuenta</label>
        <select id={`${id}-account`} disabled={Boolean(reservation)} value={accId} onChange={e => setAccId(e.target.value)} style={inputStyle}>
          {!state.accounts.some(a => a.id === accId) && <option value={accId}>Cuenta anterior</option>}
          {state.accounts.map(a => <option key={a.id} value={a.id}>{a.name}</option>)}
        </select>
      </div>

      {/* Error */}
      {error && (
        <div role="alert" style={{
          padding:"10px 14px", borderRadius:10,
          background:"rgba(255,77,109,0.12)", color:"#ff4d6d",
          fontSize:13, fontWeight:600,
        }}>
          {error}
        </div>
      )}

      {/* Submit */}
      <button type="submit" style={{
        width:"100%", padding:"14px 0", borderRadius:14, border:"none",
        background:C.solid, color:"#fff", fontWeight:800, fontSize:15,
        cursor:"pointer", fontFamily:"inherit",
        boxShadow:`0 6px 24px ${C.solid}55`, transition:"transform 0.1s",
      }}
        onMouseDown={e => e.currentTarget.style.transform="scale(0.97)"}
        onMouseUp={e => e.currentTarget.style.transform="scale(1)"}
      >
        {reservation ? "Registrar pago" : editing
          ? "Guardar cambios"
          : type === "expense" ? "Registrar gasto" : "Registrar ingreso"}
      </button>
    </form>
  );
}

/* ═══════════════════════════════════════════════
   HISTORY
═══════════════════════════════════════════════ */

function History({ state, dispatch, filterAccountId }) {
  const [search,      setSearch]      = useState("");
  const [fType,       setFType]       = useState("all");
  const [fCat,        setFCat]        = useState("all");
  const [fAcc,        setFAcc]        = useState(filterAccountId ?? "all");
  const [fromDate,    setFromDate]    = useState("");
  const [toDate,      setToDate]      = useState("");
  const [editingTx,   setEditingTx]   = useState(null);
  const [showFilters, setShowFilters] = useState(false);

  const allCats = useMemo(() => [...new Set([
    ...(fType === "income" ? [] : state.expenseCategories),
    ...(fType === "expense" ? [] : state.incomeCategories),
    ...state.transactions.filter(t => fType === "all" || t.type === fType).map(t => t.category),
  ].filter(Boolean))].sort((a,b) => a.localeCompare(b,"es")), [state, fType]);

  const txs = useMemo(() => {
    let list = [...state.transactions].sort((a,b) => (b.date ?? "").localeCompare(a.date ?? ""));
    if (fType !== "all")  list = list.filter(t => t.type === fType);
    if (fCat  !== "all")  list = list.filter(t => categoryKey(t.category) === categoryKey(fCat));
    if (fAcc  !== "all")  list = list.filter(t => t.accountId === fAcc);
    if (fromDate) list = list.filter(t => t.date >= fromDate);
    if (toDate)   list = list.filter(t => t.date <= toDate);
    if (search.trim()) {
      const q = categoryKey(search);
      list = list.filter(t =>
        categoryKey(t.description).includes(q) ||
        categoryKey(t.category).includes(q)
      );
    }
    return list;
  }, [state.transactions, fType, fCat, fAcc, fromDate, toDate, search]);

  const exportCSV = () => {
    const rows = [["Fecha","Tipo","Categoría","Descripción","Monto","Cuenta"]];
    txs.forEach(t => {
      const acc = state.accounts.find(a => a.id === t.accountId)?.name || "";
      rows.push([t.date, t.type==="expense"?"Gasto":"Ingreso", t.category, t.description||"", t.amount, acc]);
    });
    const csv = rows.map(row => row.map(value => {
      const cell = String(value ?? "");
      const escaped = typeof value === "string" && /^[=+@\-\t\r\n]/.test(cell) ? "'" + cell : cell;
      return `"${escaped.replaceAll('"', '""')}"`;
    }).join(",")).join("\n");
    const a = document.createElement("a");
    a.href = "data:text/csv;charset=utf-8,\uFEFF" + encodeURIComponent(csv);
    a.download = `finflow_${todayISO()}.csv`;
    a.click();
  };

  const selStyle = {
    padding:"8px 12px", background:"var(--surface)", border:"1.5px solid var(--border)",
    borderRadius:10, color:"var(--text)", fontSize:13, fontFamily:"inherit", outline:"none",
  };

  return (
    <div style={{ display:"flex", flexDirection:"column", gap:16 }}>
      {/* Search + filter toggle */}
      <div style={{ display:"flex", gap:8 }}>
        <input value={search} onChange={e => setSearch(e.target.value)}
          placeholder="Buscar movimientos…"
          style={{ ...selStyle, flex:1, width:"auto", minWidth:0 }}/>
        <button onClick={() => setShowFilters(f=>!f)} style={{
          ...selStyle, cursor:"pointer", display:"flex", alignItems:"center", gap:6, whiteSpace:"nowrap",
          background: showFilters ? PALETTE.accentLight : "var(--surface)",
          borderColor: showFilters ? PALETTE.accent : "var(--border)",
          color: showFilters ? PALETTE.accent : "var(--muted)",
        }}>
          <Ic n="tag" size={14}/> Filtros
        </button>
        <button aria-label="Exportar CSV" onClick={exportCSV} style={{
          ...selStyle, cursor:"pointer", display:"flex", alignItems:"center", gap:6,
          color:"var(--muted)",
        }}>
          <Ic n="download" size={14}/>
        </button>
      </div>

      {/* Expanded filters */}
      {showFilters && (
        <div style={{
          background:"var(--card)", border:"1px solid var(--border)", borderRadius:16,
          padding:16, display:"grid", gridTemplateColumns:"1fr 1fr", gap:10,
        }}>
          {[
            [fType, value => { setFType(value); setFCat("all"); }, [["all","Todos"],["expense","Gastos"],["income","Ingresos"]]],
            [fCat,  setFCat,  [["all","Categorías"], ...allCats.map(c=>[c,c])]],
            [fAcc,  setFAcc,  [["all","Cuentas"], ...state.accounts.map(a=>[a.id,a.name])]],
          ].map(([val, setter, opts], i) => (
            <select key={i} value={val} onChange={e=>setter(e.target.value)} aria-label={["Tipo de movimiento","Filtrar por categoría","Filtrar por cuenta"][i]} style={{ ...selStyle, minWidth:0 }}>
              {opts.map(([v,l]) => <option key={v} value={v}>{l}</option>)}
            </select>
          ))}
          <input aria-label="Desde" type="date" value={fromDate} onChange={e=>setFromDate(e.target.value)} style={selStyle} placeholder="Desde"/>
          <input aria-label="Hasta" type="date" value={toDate}   onChange={e=>setToDate(e.target.value)}   style={selStyle} placeholder="Hasta"/>
        </div>
      )}

      {/* Count */}
      <div style={{ fontSize:12, color:"var(--muted)", fontWeight:600 }}>
        {txs.length} movimiento{txs.length!==1?"s":""}
      </div>

      {/* List */}
      {txs.length === 0 ? (
        <div style={{
          background:"var(--card)", border:"1px solid var(--border)", borderRadius:16,
          padding:"50px 20px", textAlign:"center", color:"var(--muted)",
        }}>
          <div style={{ fontSize:40, marginBottom:10, opacity:0.3 }}>📋</div>
          <div style={{ fontWeight:700 }}>Sin movimientos</div>
        </div>
      ) : (
        <div style={{ display:"flex", flexDirection:"column", gap:8 }}>
          {txs.map(tx => {
            const acc = state.accounts.find(a => a.id === tx.accountId);
            const C = PALETTE[tx.type];
            return (
              <div key={tx.id} style={{
                background:"var(--card)", border:"1px solid var(--border)", borderRadius:14,
                padding:"12px 14px", display:"flex", alignItems:"center", gap:12,
              }}>
                {/* Color bar */}
                <div style={{ width:3, height:42, borderRadius:4, background:C.solid, flexShrink:0 }}/>
                {/* Info */}
                <div style={{ flex:1, minWidth:0 }}>
                  <div style={{ display:"flex", alignItems:"center", gap:8, flexWrap:"wrap", marginBottom:2 }}>
                    <span style={{
                      fontSize:12, fontWeight:700, color:C.text,
                      background:C.light, padding:"2px 8px", borderRadius:20,
                    }}>{tx.category}</span>
                    {acc && (
                      <span style={{
                        fontSize:11, padding:"2px 8px", borderRadius:20,
                        background:`${acc.color}18`, color:acc.color, fontWeight:600,
                      }}>{acc.name}</span>
                    )}
                  </div>
                  {tx.description && (
                    <div style={{ fontSize:13, color:"var(--text)", whiteSpace:"nowrap", overflow:"hidden", textOverflow:"ellipsis" }}>
                      {tx.description}
                    </div>
                  )}
                  <div style={{ fontSize:11, color:"var(--muted)", marginTop:2 }}>
                    {tx.date}
                    {state.reservePayments.some(p => p.transactionId === tx.id) && " · Pago desde reserva"}
                  </div>
                </div>
                {/* Amount */}
                <div style={{ fontWeight:900, fontSize:15, color:C.text, flexShrink:0, textAlign:"right" }}>
                  {tx.type==="expense"?"-":"+"}{fmtCurrency(tx.amount)}
                </div>
                {/* Actions */}
                <div style={{ display:"flex", flexDirection:"column", gap:4, flexShrink:0 }}>
                  <button aria-label="Editar movimiento" onClick={() => setEditingTx(tx)} style={{
                    padding:"5px 6px", borderRadius:8, border:"none", cursor:"pointer",
                    background:"transparent", color:"var(--muted)", display:"flex",
                  }}>
                    <Ic n="edit" size={14}/>
                  </button>
                  <button aria-label="Borrar movimiento" onClick={() => window.confirm(state.reservePayments.some(p => p.transactionId === tx.id)
                    ? "¿Borrar este gasto? El monto aplicado volverá a la reserva."
                    : "¿Borrar este movimiento?") && dispatch({ type:"DELETE_TX", payload:tx.id })} style={{
                    padding:"5px 6px", borderRadius:8, border:"none", cursor:"pointer",
                    background:"transparent", color:"var(--muted)", display:"flex",
                  }}>
                    <Ic n="trash" size={14}/>
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      )}

      <Modal open={!!editingTx} onClose={() => setEditingTx(null)} title="Editar movimiento">
        {editingTx && (
          <TransactionForm
            initialType={editingTx.type}
            state={state}
            dispatch={dispatch}
            onClose={() => setEditingTx(null)}
            editing={editingTx}
          />
        )}
      </Modal>
    </div>
  );
}

/* ═══════════════════════════════════════════════
   TEMPLATES
═══════════════════════════════════════════════ */

function Templates({ state, dispatch }) {
  const [showForm, setShowForm] = useState(false);
  const [tName,    setTName]    = useState("");
  const [tAmount,  setTAmount]  = useState("");
  const [tCat,     setTCat]     = useState("");
  const [tFreq,    setTFreq]    = useState("monthly");
  const [tType,    setTType]    = useState("expense");
  const [tError,   setTError]   = useState("");

  const FREQS = [["daily","Diario"],["weekly","Semanal"],["monthly","Mensual"]];

  const submitTemplate = (e) => {
    e.preventDefault();
    const parsed = parseAmount(tAmount);
    if (!tName.trim())          return setTError("Escribí un nombre");
    if (!parsed || parsed <= 0) return setTError("Ingresá un monto válido");
    if (!tCat.trim())           return setTError("Escribí una categoría");
    dispatch({ type:"ADD_TEMPLATE", payload:{ id:genId(), name:tName.trim(), amount:parsed, category:tCat.trim(), frequency:tFreq, type:tType }});
    setTName(""); setTAmount(""); setTCat(""); setTFreq("monthly"); setTType("expense"); setTError(""); setShowForm(false);
  };

  const loadTemplate = (tpl) => {
    dispatch({ type:"ADD_TX", payload:{
      id:genId(), type:tpl.type, amount:tpl.amount,
      category:tpl.category, description:tpl.name,
      date:todayISO(), accountId:state.accounts[0]?.id||"",
    }});
  };

  const FREQ_LABEL = { daily:"Diario", weekly:"Semanal", monthly:"Mensual" };
  const inputStyle = {
    width:"100%", padding:"11px 14px", boxSizing:"border-box",
    background:"var(--surface)", border:"1.5px solid var(--border)",
    borderRadius:12, color:"var(--text)", fontSize:14, fontFamily:"inherit", outline:"none",
  };

  return (
    <div style={{ display:"flex", flexDirection:"column", gap:16 }}>
      <div style={{ display:"flex", justifyContent:"space-between", alignItems:"center" }}>
        <div style={{ fontWeight:800, fontSize:16, color:"var(--text)" }}>Plantillas recurrentes</div>
        <button onClick={() => setShowForm(true)} style={{
          padding:"9px 16px", borderRadius:12, border:"none",
          background:PALETTE.accent, color:"#fff", fontWeight:700, fontSize:13,
          cursor:"pointer", display:"flex", alignItems:"center", gap:6, fontFamily:"inherit",
          boxShadow:`0 4px 16px ${PALETTE.accent}44`,
        }}>
          <Ic n="plus" size={15}/> Nueva
        </button>
      </div>

      {state.templates.length === 0 ? (
        <div style={{
          background:"var(--card)", border:"1px solid var(--border)", borderRadius:16,
          padding:"50px 20px", textAlign:"center", color:"var(--muted)",
        }}>
          <div style={{ fontSize:40, marginBottom:10, opacity:0.3 }}>🔄</div>
          <div style={{ fontWeight:700 }}>Sin plantillas</div>
          <div style={{ fontSize:13, marginTop:6 }}>Creá plantillas para cargar gastos recurrentes rápido</div>
        </div>
      ) : (
        <div style={{ display:"grid", gridTemplateColumns:"1fr 1fr", gap:12 }}>
          {state.templates.map(tpl => {
            const C = PALETTE[tpl.type];
            return (
              <div key={tpl.id} style={{
                background:"var(--card)", border:`1.5px solid ${C.solid}44`,
                borderRadius:16, padding:"14px", display:"flex", flexDirection:"column", gap:10,
              }}>
                <div style={{ display:"flex", justifyContent:"space-between", alignItems:"flex-start" }}>
                  <div>
                    <div style={{ fontWeight:800, fontSize:14, color:"var(--text)" }}>{tpl.name}</div>
                    <div style={{ fontSize:12, color:"var(--muted)", marginTop:2 }}>{tpl.category} · {FREQ_LABEL[tpl.frequency]}</div>
                  </div>
                  <button onClick={() => dispatch({ type:"DELETE_TEMPLATE", payload:tpl.id })} style={{
                    padding:5, border:"none", background:"none", cursor:"pointer", color:"var(--muted)",
                  }}><Ic n="trash" size={13}/></button>
                </div>
                <div style={{ fontWeight:900, fontSize:18, color:C.text }}>{fmtCurrency(tpl.amount)}</div>
                <button onClick={() => loadTemplate(tpl)} style={{
                  padding:"9px 0", borderRadius:10, border:"none",
                  background:C.solid, color:"#fff", fontWeight:700, fontSize:13,
                  cursor:"pointer", fontFamily:"inherit", display:"flex", alignItems:"center", justifyContent:"center", gap:5,
                  boxShadow:`0 3px 12px ${C.solid}44`,
                }}>
                  <Ic n="zap" size={14}/> Cargar ahora
                </button>
              </div>
            );
          })}
        </div>
      )}

      {/* New template modal */}
      <Modal open={showForm} onClose={() => { setShowForm(false); setTError(""); }} title="Nueva plantilla">
        <form onSubmit={submitTemplate} style={{ display:"flex", flexDirection:"column", gap:16 }}>
          {/* Type */}
          <div style={{ display:"flex", borderRadius:14, overflow:"hidden", border:"1.5px solid var(--border)", padding:4, gap:4, background:"var(--surface)" }}>
            {[["expense","Gasto",PALETTE.expense.solid],["income","Ingreso",PALETTE.income.solid]].map(([k,l,bg])=>(
              <button key={k} type="button" onClick={() => setTType(k)} style={{
                flex:1, padding:"10px 0", borderRadius:10, border:"none", cursor:"pointer",
                fontWeight:800, fontSize:14, fontFamily:"inherit",
                background: tType===k ? bg : "transparent",
                color: tType===k ? "#fff" : "var(--muted)",
              }}>{l}</button>
            ))}
          </div>
          {[["Nombre","text",tName,setTName,"Ej: Netflix"],["Monto","text",tAmount,setTAmount,"0"],["Categoría","text",tCat,setTCat,"Ej: Servicios"]].map(([lbl,tp,val,setter,ph])=>(
            <div key={lbl}>
              <div style={{ fontSize:11,fontWeight:700,letterSpacing:"0.08em",textTransform:"uppercase",color:"var(--muted)",marginBottom:8 }}>{lbl}</div>
              <input type={tp} inputMode={lbl === "Monto" ? "decimal" : undefined} aria-label={lbl} value={val} onChange={e=>{setter(e.target.value);setTError("");}} placeholder={ph} style={inputStyle}/>
            </div>
          ))}
          {/* Frequency */}
          <div>
            <div style={{ fontSize:11,fontWeight:700,letterSpacing:"0.08em",textTransform:"uppercase",color:"var(--muted)",marginBottom:8 }}>Frecuencia</div>
            <div style={{ display:"flex", gap:8 }}>
              {FREQS.map(([v,l])=>(
                <button key={v} type="button" onClick={()=>setTFreq(v)} style={{
                  flex:1, padding:"9px 0", borderRadius:10, border:`1.5px solid ${tFreq===v?PALETTE.accent:"var(--border)"}`,
                  background:tFreq===v?PALETTE.accentLight:"var(--surface)",
                  color:tFreq===v?PALETTE.accent:"var(--muted)",
                  fontWeight:tFreq===v?700:500, fontSize:13, cursor:"pointer", fontFamily:"inherit",
                }}>{l}</button>
              ))}
            </div>
          </div>
          {tError && <div style={{ padding:"10px 14px",borderRadius:10,background:"rgba(255,77,109,0.12)",color:"#ff4d6d",fontSize:13,fontWeight:600 }}>{tError}</div>}
          <button type="submit" style={{
            padding:"14px 0", borderRadius:14, border:"none",
            background:PALETTE.accent, color:"#fff", fontWeight:800, fontSize:15,
            cursor:"pointer", fontFamily:"inherit", boxShadow:`0 6px 24px ${PALETTE.accent}44`,
          }}>Guardar plantilla</button>
        </form>
      </Modal>
    </div>
  );
}

/* ═══════════════════════════════════════════════
   SETTINGS
═══════════════════════════════════════════════ */

function Settings({ state, dispatch, onRestore }) {
  const [newAccName, setNewAccName] = useState("");
  const [newAccClr,  setNewAccClr]  = useState("#7c6af7");

  const inputStyle = {
    flex:1, minWidth:0, padding:"9px 12px", background:"var(--surface)",
    border:"1.5px solid var(--border)", borderRadius:10,
    color:"var(--text)", fontSize:13, fontFamily:"inherit", outline:"none",
  };

  const addAcc = () => {
    if (!newAccName.trim()) return;
    dispatch({ type:"ADD_ACCOUNT", payload:{ id:genId(), name:newAccName.trim(), color:newAccClr }});
    setNewAccName(""); setNewAccClr("#7c6af7");
  };

  return (
    <div className="ff-stack">
      <CategorySettings kind="expense" state={state} dispatch={dispatch}/>
      <CategorySettings kind="income" state={state} dispatch={dispatch}/>
      <BackupPanel state={state} dispatch={dispatch} onRestore={onRestore}/>

      {/* Accounts */}
      <div style={{ background:"var(--card)", border:"1px solid var(--border)", borderRadius:16, padding:18 }}>
        <div style={{ fontWeight:800, fontSize:14, color:"var(--text)", marginBottom:14 }}>Cuentas</div>
        <div style={{ display:"flex", gap:8, marginBottom:14 }}>
          <input aria-label="Nombre de cuenta" value={newAccName} onChange={e=>setNewAccName(e.target.value)}
            onKeyDown={e => e.key==="Enter" && (e.preventDefault(), addAcc())}
            placeholder="Nombre de cuenta…" style={inputStyle}/>
          <input type="color" value={newAccClr} onChange={e=>setNewAccClr(e.target.value)} style={{
            width:40, height:38, borderRadius:10, border:"1.5px solid var(--border)",
            cursor:"pointer", background:"var(--surface)", padding:4,
          }}/>
          <button aria-label="Agregar cuenta" onClick={addAcc} style={{
            padding:"9px 14px", borderRadius:10, border:"none",
            background:PALETTE.accent, color:"#fff", cursor:"pointer", display:"flex", alignItems:"center",
          }}><Ic n="plus" size={16}/></button>
        </div>
        <div style={{ display:"flex", flexDirection:"column", gap:8 }}>
          {state.accounts.map(a => (
            <div key={a.id} style={{
              display:"flex", alignItems:"center", gap:10,
              padding:"10px 14px", borderRadius:12, background:"var(--surface)",
            }}>
              <div style={{ width:12, height:12, borderRadius:4, background:a.color, flexShrink:0 }}/>
              <span style={{ flex:1, fontSize:14, fontWeight:600, color:"var(--text)" }}>{a.name}</span>
              {!accountInUse(state, a.id) && state.accounts.length > 1 && (
                <button aria-label={`Quitar cuenta ${a.name}`} onClick={() => dispatch({ type:"DEL_ACCOUNT", payload:a.id })} style={{
                  padding:5, border:"none", background:"none", cursor:"pointer", color:"var(--muted)", display:"flex",
                }}><Ic n="trash" size={14}/></button>
              )}
            </div>
          ))}
        </div>
      </div>

      {/* Danger */}
      <div style={{ background:"var(--card)", border:"1px solid rgba(255,77,109,0.2)", borderRadius:16, padding:18 }}>
        <div style={{ fontWeight:800, fontSize:14, color:PALETTE.expense.solid, marginBottom:12 }}>Zona de peligro</div>
        <button
          onClick={() => window.confirm("¿Borrar todos los datos? Esta acción no se puede deshacer.") && dispatch({ type:"RESET" })}
          style={{
            padding:"10px 20px", borderRadius:12, border:"1.5px solid rgba(255,77,109,0.3)",
            background:"rgba(255,77,109,0.08)", color:PALETTE.expense.solid,
            fontWeight:700, fontSize:13, cursor:"pointer", fontFamily:"inherit",
          }}>
          Borrar todos los datos
        </button>
      </div>
    </div>
  );
}

/* ═══════════════════════════════════════════════
   FAB
═══════════════════════════════════════════════ */

function FAB({ onExpense, onIncome }) {
  const [open, setOpen] = useState(false);

  return (
    <div style={{ position:"fixed", bottom:84, right:20, zIndex:100, display:"flex", flexDirection:"column", alignItems:"flex-end", gap:12 }}>
      {open && (
        <>
          <button onClick={() => { setOpen(false); onIncome(); }} style={{
            display:"flex", alignItems:"center", gap:10,
            padding:"11px 20px", borderRadius:30, border:"none",
            background:PALETTE.income.solid, color:"#fff",
            fontWeight:800, fontSize:14, cursor:"pointer", fontFamily:"inherit",
            boxShadow:`0 6px 24px ${PALETTE.income.solid}60`,
            animation:"slideUp 0.18s ease",
          }}>
            <Ic n="plus" size={16}/> Ingreso
          </button>
          <button onClick={() => { setOpen(false); onExpense(); }} style={{
            display:"flex", alignItems:"center", gap:10,
            padding:"11px 20px", borderRadius:30, border:"none",
            background:PALETTE.expense.solid, color:"#fff",
            fontWeight:800, fontSize:14, cursor:"pointer", fontFamily:"inherit",
            boxShadow:`0 6px 24px ${PALETTE.expense.solid}60`,
            animation:"slideUp 0.14s ease",
          }}>
            <Ic n="minus" size={16}/> Gasto
          </button>
        </>
      )}
      <button type="button" aria-label={open ? "Cerrar acciones" : "Agregar movimiento"} aria-expanded={open} onClick={() => setOpen(o => !o)} style={{
        width:58, height:58, borderRadius:"50%", border:"none",
        background:PALETTE.accent, color:"#fff",
        display:"flex", alignItems:"center", justifyContent:"center",
        cursor:"pointer", boxShadow:`0 6px 28px ${PALETTE.accent}70`,
        transform: open ? "rotate(45deg)" : "rotate(0deg)",
        transition:"transform 0.25s cubic-bezier(.34,1.56,.64,1)",
        fontSize:28,
      }}>
        <Ic n="plus" size={26}/>
      </button>
      <style>{`
        @keyframes slideUp {
          from { opacity:0; transform:translateY(12px); }
          to   { opacity:1; transform:translateY(0); }
        }
      `}</style>
    </div>
  );
}

/* ═══════════════════════════════════════════════
   BOTTOM NAV
═══════════════════════════════════════════════ */

const TABS = [
  { id:"dashboard", label:"Inicio", icon:"chart" },
  { id:"history", label:"Historial", icon:"list" },
  { id:"income", label:"Ingresos", icon:"wallet" },
  { id:"reserves", label:"Reservas", icon:"reserve" },
  { id:"planning", label:"Este mes", icon:"calendar" },
  { id:"settings", label:"Config", icon:"settings" },
];

/* ═══════════════════════════════════════════════
   ROOT APP
═══════════════════════════════════════════════ */

const PLAN_VIEWS = [
  { id: "schedule", label: "Vencimientos" },
  { id: "budgets", label: "Presupuestos" },
  { id: "transfers", label: "Transferencias" },
  { id: "templates", label: "Plantillas" },
];

function Planning({ state, dispatch, filterAccountId }) {
  const [view, setView] = useState("schedule");
  const props = { state, dispatch, filterAccountId };
  return <div className="ff-planning">
    <div className="ff-planning-nav" role="group" aria-label="Secciones de planificación">
      {PLAN_VIEWS.map(item => <button key={item.id} type="button" aria-pressed={view === item.id} onClick={() => setView(item.id)}>{item.label}</button>)}
    </div>
    {view === "schedule" && <SchedulePanel {...props}/>}
    {view === "budgets" && <BudgetsPanel {...props}/>}
    {view === "transfers" && <TransfersPanel {...props}/>}
    {view === "templates" && <Templates {...props}/>}
  </div>;
}

export default function App() {
  const [state, dispatch] = useReducer(reducer, undefined, () => loadState());
  const [tab, setTab] = useState("dashboard");
  const [txModal, setTxModal] = useState(null);
  const [filterAccId, setFilterAccId] = useState("all");
  const selectedAccount = state.accounts.some(a => a.id === filterAccId) ? filterAccId : null;
  const { available } = accountSummary(state, selectedAccount);
  const selectTab = destination => { setTab(destination); window.scrollTo(0, 0); };

  function restoreBackup(restored) {
    const next = normalizeState(restored);
    if (!saveState(next)) return false;
    setFilterAccId("all");
    dispatch({ type:"RESTORE_BACKUP", payload:next });
    return true;
  }

  useEffect(() => { saveState(state); }, [state]);
  useEffect(() => { document.documentElement.dataset.theme = state.darkMode ? "dark" : "light"; }, [state.darkMode]);

  return (
    <>
      <header className="ff-header">
        <div className="ff-header-inner">
          <button type="button" className="ff-brand" onClick={() => selectTab("dashboard")} aria-label="Finflow, inicio">
            <span className="ff-mark"><Ic n="wallet" size={21}/></span>
            <span><strong>FinFlow</strong><small>Disponible: {fmtCurrency(available)}</small></span>
          </button>
          <div className="ff-header-controls">
            <label>
              <span className="ff-sr-only">Filtrar vista por cuenta</span>
              <select aria-label="Filtrar vista por cuenta" value={selectedAccount ?? "all"} onChange={e => setFilterAccId(e.target.value)}>
                <option value="all">Todas las cuentas</option>
                {state.accounts.map(a => <option key={a.id} value={a.id}>{a.name}</option>)}
              </select>
            </label>
            <button className="ff-theme" type="button" aria-label={state.darkMode ? "Activar tema claro" : "Activar tema oscuro"} onClick={() => dispatch({ type:"TOGGLE_DARK" })}>
              <Ic n={state.darkMode ? "sun" : "moon"} size={19}/>
            </button>
          </div>
        </div>
      </header>

      <main className="ff-main">
        {tab === "dashboard" && <Dashboard state={state} filterAccountId={selectedAccount} onOpenReserves={() => selectTab("reserves")} onOpenIncome={() => selectTab("income")} onOpenPlan={() => selectTab("planning")}/>}
        {tab === "history" && <History key={selectedAccount ?? "all"} state={state} dispatch={dispatch} filterAccountId={selectedAccount}/>}
        {tab === "income" && <IncomePanel state={state} dispatch={dispatch} onAddIncome={accountId => setTxModal({ type:"income", accountId, lockType:true })} onEditIncome={editing => setTxModal({ type:"income", editing, lockType:true })}/>}
        {tab === "reserves" && <ReservationsPanel state={state} dispatch={dispatch} filterAccountId={selectedAccount}
          onPayReserve={reservation => setTxModal({ type:"expense", reservation, lockType:true })}/>}
        {tab === "planning" && <Planning state={state} dispatch={dispatch} filterAccountId={selectedAccount}/>}
        {tab === "settings" && <Settings state={state} dispatch={dispatch} onRestore={restoreBackup}/>}
      </main>

      <FAB onExpense={() => setTxModal({ type:"expense", accountId:selectedAccount })} onIncome={() => setTxModal({ type:"income", accountId:selectedAccount })}/>

      <nav className="ff-nav" aria-label="Navegación principal">
        <div className="ff-nav-inner">
          {TABS.map(t => <button key={t.id} type="button" onClick={() => selectTab(t.id)} aria-current={tab === t.id ? "page" : undefined}>
            <Ic n={t.icon} size={19}/><span>{t.label}</span>
          </button>)}
        </div>
      </nav>

      {txModal && <Modal open onClose={() => setTxModal(null)} title={txModal.reservation ? "Pagar desde reserva" : txModal.editing ? "Editar ingreso" : txModal.type === "income" ? "Nuevo ingreso" : "Nuevo gasto"}>
        <TransactionForm initialType={txModal.type} preferredAccountId={txModal.accountId} lockType={txModal.lockType} editing={txModal.editing} reservation={txModal.reservation} state={state} dispatch={dispatch} onClose={() => setTxModal(null)}/>
      </Modal>}
    </>
  );
}
