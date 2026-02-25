import { useReducer, useState, useEffect, useMemo, useCallback } from "react";
import {
  PieChart, Pie, Cell, BarChart, Bar, XAxis, YAxis,
  Tooltip, ResponsiveContainer, Legend,
} from "recharts";

/* ═══════════════════════════════════════════════
   THEME & CONSTANTS
═══════════════════════════════════════════════ */

const PALETTE = {
  income: { solid: "#00c896", light: "rgba(0,200,150,0.12)", text: "#00c896" },
  expense: { solid: "#ff4d6d", light: "rgba(255,77,109,0.12)", text: "#ff4d6d" },
  accent: "#7c6af7",
  accentLight: "rgba(124,106,247,0.15)",
  pie: ["#7c6af7","#00c896","#ff4d6d","#f7b731","#45aaf2","#fd9644","#a55eea","#26de81","#fc5c65","#4bcffa"],
};

const MONTHS_SHORT = ["Ene","Feb","Mar","Abr","May","Jun","Jul","Ago","Sep","Oct","Nov","Dic"];

const genId = () => `${Date.now()}-${Math.random().toString(36).slice(2,7)}`;
const todayISO = () => new Date().toISOString().slice(0,10);

const fmtCurrency = (n) =>
  new Intl.NumberFormat("es-AR", {
    style: "currency", currency: "ARS",
    minimumFractionDigits: 0, maximumFractionDigits: 0,
  }).format(n ?? 0);

const fmtK = (n) => {
  const abs = Math.abs(n);
  if (abs >= 1_000_000) return `${(n/1_000_000).toFixed(1)}M`;
  if (abs >= 1_000)     return `${(n/1_000).toFixed(0)}k`;
  return String(n);
};

/* ═══════════════════════════════════════════════
   DEFAULT STATE
═══════════════════════════════════════════════ */

const DEFAULT_STATE = {
  darkMode: true,
  accounts: [
    { id: "personal", name: "Personal",  color: "#7c6af7" },
    { id: "negocio",  name: "Negocio",   color: "#00c896" },
    { id: "trading",  name: "Trading",   color: "#f7b731" },
  ],
  expenseCategories: ["Comida","Transporte","Salud","Entretenimiento","Servicios","Educación","Otros"],
  incomeCategories:  ["Ventas","Trading","Freelance","Salario","Inversiones","Otros"],
  transactions: [],
  templates: [],
};

/* ═══════════════════════════════════════════════
   PERSISTENCE
═══════════════════════════════════════════════ */

const LS_KEY = "finflow_v2";

function loadState() {
  try {
    const raw = localStorage.getItem(LS_KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      return { ...DEFAULT_STATE, ...parsed };
    }
  } catch (_) {}
  return { ...DEFAULT_STATE };
}

function saveState(state) {
  try { localStorage.setItem(LS_KEY, JSON.stringify(state)); } catch (_) {}
}

/* ═══════════════════════════════════════════════
   REDUCER
═══════════════════════════════════════════════ */

function reducer(state, action) {
  let next = state;

  switch (action.type) {
    case "ADD_TX":
      next = { ...state, transactions: [action.payload, ...state.transactions] };
      break;
    case "UPDATE_TX":
      next = { ...state, transactions: state.transactions.map(t => t.id === action.payload.id ? action.payload : t) };
      break;
    case "DELETE_TX":
      next = { ...state, transactions: state.transactions.filter(t => t.id !== action.payload) };
      break;
    case "ADD_TEMPLATE":
      next = { ...state, templates: [action.payload, ...state.templates] };
      break;
    case "DELETE_TEMPLATE":
      next = { ...state, templates: state.templates.filter(t => t.id !== action.payload) };
      break;
    case "ADD_CAT":
      if (action.payload.kind === "expense")
        next = { ...state, expenseCategories: [...state.expenseCategories, action.payload.name] };
      else
        next = { ...state, incomeCategories: [...state.incomeCategories, action.payload.name] };
      break;
    case "DEL_CAT":
      if (action.payload.kind === "expense")
        next = { ...state, expenseCategories: state.expenseCategories.filter(c => c !== action.payload.name) };
      else
        next = { ...state, incomeCategories: state.incomeCategories.filter(c => c !== action.payload.name) };
      break;
    case "ADD_ACCOUNT":
      next = { ...state, accounts: [...state.accounts, action.payload] };
      break;
    case "DEL_ACCOUNT":
      next = { ...state, accounts: state.accounts.filter(a => a.id !== action.payload) };
      break;
    case "TOGGLE_DARK":
      next = { ...state, darkMode: !state.darkMode };
      break;
    case "RESET":
      next = { ...DEFAULT_STATE, darkMode: state.darkMode };
      break;
    default:
      return state;
  }

  saveState(next);
  return next;
}

/* ═══════════════════════════════════════════════
   ICONS
═══════════════════════════════════════════════ */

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
      style={style}>
      <path d={ICON_PATHS[n]} />
    </svg>
  );
}

/* ═══════════════════════════════════════════════
   MODAL
═══════════════════════════════════════════════ */

function Modal({ open, onClose, title, children }) {
  useEffect(() => {
    document.body.style.overflow = open ? "hidden" : "";
    return () => { document.body.style.overflow = ""; };
  }, [open]);

  if (!open) return null;

  return (
    <div style={{
      position:"fixed", inset:0, zIndex:200,
      display:"flex", alignItems:"flex-end", justifyContent:"center",
      background:"rgba(0,0,0,0.7)", backdropFilter:"blur(6px)",
    }} onClick={e => e.currentTarget === e.target && onClose()}>
      <div style={{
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
          <span style={{ fontWeight:800, fontSize:17, color:"var(--text)" }}>{title}</span>
          <button onClick={onClose} style={{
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

function TransactionForm({ initialType = "expense", state, dispatch, onClose, editing = null }) {
  const [type, setType]       = useState(editing?.type ?? initialType);
  const [amount, setAmount]   = useState(editing?.amount != null ? String(editing.amount) : "");
  const [cat, setCat]         = useState(editing?.category ?? "");
  const [desc, setDesc]       = useState(editing?.description ?? "");
  const [date, setDate]       = useState(editing?.date ?? todayISO());
  const [accId, setAccId]     = useState(editing?.accountId ?? state.accounts[0]?.id ?? "");
  const [error, setError]     = useState("");

  const cats = type === "expense" ? state.expenseCategories : state.incomeCategories;
  const C = PALETTE[type];

  // Reset category when type changes (to avoid stale category from other type)
  const handleTypeChange = (t) => {
    setType(t);
    setCat("");
    setError("");
  };

  const handleSubmit = (e) => {
    e.preventDefault();
    const parsedAmount = parseFloat(amount);
    if (!amount || isNaN(parsedAmount) || parsedAmount <= 0) {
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

    const tx = {
      id:          editing?.id ?? genId(),
      type,
      amount:      parsedAmount,
      category:    cat.trim(),
      description: desc.trim(),
      date,
      accountId:   accId,
    };

    dispatch({ type: editing ? "UPDATE_TX" : "ADD_TX", payload: tx });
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

      {/* Type toggle */}
      <div style={{ display:"flex", borderRadius:14, overflow:"hidden", border:"1.5px solid var(--border)", padding:4, gap:4, background:"var(--surface)" }}>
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
      </div>

      {/* Amount */}
      <div>
        <label style={labelStyle}>Monto</label>
        <div style={{ position:"relative" }}>
          <span style={{
            position:"absolute", left:14, top:"50%", transform:"translateY(-50%)",
            color:C.text, fontWeight:800, fontSize:18, pointerEvents:"none",
          }}>$</span>
          <input
            type="number" step="any" min="0" value={amount}
            onChange={e => { setAmount(e.target.value); setError(""); }}
            placeholder="0"
            style={{ ...inputStyle, paddingLeft:30, fontSize:22, fontWeight:800, color:C.text }}
          />
        </div>
      </div>

      {/* Category chips */}
      <div>
        <label style={labelStyle}>Categoría</label>
        <div style={{ display:"flex", flexWrap:"wrap", gap:8, marginBottom:10 }}>
          {cats.map(c => {
            const selected = cat === c;
            return (
              <button key={c} type="button" onClick={() => { setCat(c); setError(""); }} style={{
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
          value={!cats.includes(cat) ? cat : ""}
          onChange={e => { setCat(e.target.value); setError(""); }}
          placeholder="O escribí una personalizada…"
          style={{ ...inputStyle, fontSize:13 }}
        />
      </div>

      {/* Description */}
      <div>
        <label style={labelStyle}>Descripción <span style={{ textTransform:"none", fontWeight:400 }}>(opcional)</span></label>
        <input value={desc} onChange={e => setDesc(e.target.value)}
          placeholder="Ej: Almuerzo con cliente…" style={inputStyle}/>
      </div>

      {/* Date */}
      <div>
        <label style={labelStyle}>Fecha</label>
        <input type="date" value={date} onChange={e => setDate(e.target.value)}
          style={inputStyle} required/>
      </div>

      {/* Account */}
      <div>
        <label style={labelStyle}>Cuenta</label>
        <select value={accId} onChange={e => setAccId(e.target.value)} style={inputStyle}>
          {state.accounts.map(a => <option key={a.id} value={a.id}>{a.name}</option>)}
        </select>
      </div>

      {/* Error */}
      {error && (
        <div style={{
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
        {editing
          ? "Guardar cambios"
          : type === "expense" ? "Registrar gasto" : "Registrar ingreso"}
      </button>
    </form>
  );
}

/* ═══════════════════════════════════════════════
   DASHBOARD
═══════════════════════════════════════════════ */

function Dashboard({ state, filterAccountId }) {
  const txs = useMemo(() =>
    filterAccountId
      ? state.transactions.filter(t => t.accountId === filterAccountId)
      : state.transactions,
    [state.transactions, filterAccountId]
  );

  const totalIncome  = useMemo(() => txs.filter(t => t.type==="income" ).reduce((s,t)=>s+t.amount,0), [txs]);
  const totalExpense = useMemo(() => txs.filter(t => t.type==="expense").reduce((s,t)=>s+t.amount,0), [txs]);
  const balance      = totalIncome - totalExpense;

  const expByCat = useMemo(() => {
    const m = {};
    txs.filter(t=>t.type==="expense").forEach(t=>{ m[t.category]=(m[t.category]||0)+t.amount; });
    return Object.entries(m).map(([name,value])=>({name,value})).sort((a,b)=>b.value-a.value);
  }, [txs]);

  const incByCat = useMemo(() => {
    const m = {};
    txs.filter(t=>t.type==="income").forEach(t=>{ m[t.category]=(m[t.category]||0)+t.amount; });
    return Object.entries(m).map(([name,value])=>({name,value})).sort((a,b)=>b.value-a.value);
  }, [txs]);

  const monthlyData = useMemo(() => {
    const m = {};
    txs.forEach(t => {
      const key = t.date?.slice(0,7);
      if (!key) return;
      if (!m[key]) m[key]={ key, income:0, expense:0 };
      m[key][t.type==="income"?"income":"expense"] += t.amount;
    });
    return Object.values(m).sort((a,b)=>a.key.localeCompare(b.key)).slice(-8).map(d => ({
      ...d,
      label: MONTHS_SHORT[parseInt(d.key.slice(5))-1]+" '"+d.key.slice(2,4),
    }));
  }, [txs]);

  const tooltipStyle = {
    backgroundColor:"var(--card)", border:"1px solid var(--border)",
    borderRadius:10, color:"var(--text)", fontSize:12,
    boxShadow:"0 4px 20px rgba(0,0,0,0.3)",
  };

  const statCard = (label, value, color) => (
    <div style={{
      background:"var(--card)", border:"1px solid var(--border)",
      borderRadius:16, padding:"16px 18px",
      borderTop:`3px solid ${color}`,
    }}>
      <div style={{ fontSize:11, fontWeight:700, letterSpacing:"0.06em", textTransform:"uppercase", color:"var(--muted)", marginBottom:6 }}>{label}</div>
      <div style={{ fontSize:22, fontWeight:900, color }}>{fmtCurrency(value)}</div>
    </div>
  );

  return (
    <div style={{ display:"flex", flexDirection:"column", gap:20 }}>
      {/* Stats */}
      <div style={{ display:"grid", gridTemplateColumns:"1fr 1fr 1fr", gap:12 }}>
        {statCard("Balance",  balance,       balance>=0 ? PALETTE.income.solid : PALETTE.expense.solid)}
        {statCard("Ingresos", totalIncome,   PALETTE.income.solid)}
        {statCard("Egresos",  totalExpense,  PALETTE.expense.solid)}
      </div>

      {txs.length === 0 ? (
        <div style={{
          background:"var(--card)", border:"1px solid var(--border)", borderRadius:16,
          padding:"60px 20px", textAlign:"center", color:"var(--muted)",
        }}>
          <div style={{ fontSize:48, marginBottom:12, opacity:0.3 }}>📊</div>
          <div style={{ fontWeight:700 }}>Sin movimientos aún</div>
          <div style={{ fontSize:13, marginTop:6 }}>Usá el botón + para agregar tu primer registro</div>
        </div>
      ) : (
        <>
          {/* Monthly chart */}
          {monthlyData.length > 0 && (
            <div style={{ background:"var(--card)", border:"1px solid var(--border)", borderRadius:16, padding:20 }}>
              <div style={{ fontWeight:800, fontSize:14, marginBottom:16, color:"var(--text)" }}>Evolución mensual</div>
              <ResponsiveContainer width="100%" height={180}>
                <BarChart data={monthlyData} margin={{ left:-15, right:8 }} barGap={4}>
                  <XAxis dataKey="label" tick={{ fontSize:10, fill:"var(--muted)", fontFamily:"inherit" }} axisLine={false} tickLine={false}/>
                  <YAxis tick={{ fontSize:10, fill:"var(--muted)", fontFamily:"inherit" }} tickFormatter={fmtK} axisLine={false} tickLine={false}/>
                  <Tooltip
                    formatter={v => fmtCurrency(v)}
                    contentStyle={tooltipStyle}
                    labelStyle={{ color:"var(--muted)", fontSize:11, marginBottom:4 }}
                  />
                  <Bar dataKey="income"  name="Ingresos" fill={PALETTE.income.solid}  radius={[6,6,0,0]} maxBarSize={32}/>
                  <Bar dataKey="expense" name="Egresos"  fill={PALETTE.expense.solid} radius={[6,6,0,0]} maxBarSize={32}/>
                  <Legend wrapperStyle={{ fontSize:11, fontFamily:"inherit" }}/>
                </BarChart>
              </ResponsiveContainer>
            </div>
          )}

          {/* Pie charts */}
          <div style={{ display:"grid", gridTemplateColumns:"1fr 1fr", gap:12 }}>
            {[
              { data: expByCat, label:"Gastos por categoría",   color: PALETTE.expense.solid },
              { data: incByCat, label:"Ingresos por categoría", color: PALETTE.income.solid  },
            ].map(({ data, label, color }) => data.length > 0 && (
              <div key={label} style={{ background:"var(--card)", border:"1px solid var(--border)", borderRadius:16, padding:"16px 12px" }}>
                <div style={{ fontWeight:800, fontSize:12, marginBottom:12, color:"var(--text)" }}>{label}</div>
                <ResponsiveContainer width="100%" height={150}>
                  <PieChart>
                    <Pie data={data} cx="50%" cy="50%" innerRadius={35} outerRadius={55} paddingAngle={4} dataKey="value" stroke="none">
                      {data.map((_,i) => <Cell key={i} fill={PALETTE.pie[i % PALETTE.pie.length]}/>)}
                    </Pie>
                    <Tooltip formatter={v => fmtCurrency(v)} contentStyle={tooltipStyle}/>
                  </PieChart>
                </ResponsiveContainer>
                {/* Legend */}
                <div style={{ display:"flex", flexDirection:"column", gap:4, marginTop:8 }}>
                  {data.slice(0,4).map((d,i) => (
                    <div key={d.name} style={{ display:"flex", alignItems:"center", gap:6, fontSize:11 }}>
                      <div style={{ width:8, height:8, borderRadius:2, flexShrink:0, background:PALETTE.pie[i % PALETTE.pie.length] }}/>
                      <span style={{ color:"var(--muted)", flex:1, overflow:"hidden", textOverflow:"ellipsis", whiteSpace:"nowrap" }}>{d.name}</span>
                      <span style={{ fontWeight:700, color:"var(--text)" }}>{fmtK(d.value)}</span>
                    </div>
                  ))}
                </div>
              </div>
            ))}
          </div>
        </>
      )}
    </div>
  );
}

/* ═══════════════════════════════════════════════
   HISTORY
═══════════════════════════════════════════════ */

function History({ state, dispatch }) {
  const [search,      setSearch]      = useState("");
  const [fType,       setFType]       = useState("all");
  const [fCat,        setFCat]        = useState("all");
  const [fAcc,        setFAcc]        = useState("all");
  const [fromDate,    setFromDate]    = useState("");
  const [toDate,      setToDate]      = useState("");
  const [editingTx,   setEditingTx]   = useState(null);
  const [showFilters, setShowFilters] = useState(false);

  const allCats = useMemo(() => [...new Set([
    ...state.expenseCategories,
    ...state.incomeCategories,
    ...state.transactions.map(t => t.category),
  ])].sort(), [state]);

  const txs = useMemo(() => {
    let list = [...state.transactions].sort((a,b) => b.date?.localeCompare(a.date));
    if (fType !== "all")  list = list.filter(t => t.type === fType);
    if (fCat  !== "all")  list = list.filter(t => t.category === fCat);
    if (fAcc  !== "all")  list = list.filter(t => t.accountId === fAcc);
    if (fromDate) list = list.filter(t => t.date >= fromDate);
    if (toDate)   list = list.filter(t => t.date <= toDate);
    if (search.trim()) {
      const q = search.toLowerCase();
      list = list.filter(t =>
        t.description?.toLowerCase().includes(q) ||
        t.category?.toLowerCase().includes(q)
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
    const csv = rows.map(r => r.map(c => `"${c}"`).join(",")).join("\n");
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
          style={{ ...selStyle, flex:1, width:"auto" }}/>
        <button onClick={() => setShowFilters(f=>!f)} style={{
          ...selStyle, cursor:"pointer", display:"flex", alignItems:"center", gap:6, whiteSpace:"nowrap",
          background: showFilters ? PALETTE.accentLight : "var(--surface)",
          borderColor: showFilters ? PALETTE.accent : "var(--border)",
          color: showFilters ? PALETTE.accent : "var(--muted)",
        }}>
          <Ic n="tag" size={14}/> Filtros
        </button>
        <button onClick={exportCSV} style={{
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
            [fType, setFType, [["all","Todos"],["expense","Gastos"],["income","Ingresos"]]],
            [fCat,  setFCat,  [["all","Categorías"], ...allCats.map(c=>[c,c])]],
            [fAcc,  setFAcc,  [["all","Cuentas"], ...state.accounts.map(a=>[a.id,a.name])]],
          ].map(([val, setter, opts], i) => (
            <select key={i} value={val} onChange={e=>setter(e.target.value)} style={selStyle}>
              {opts.map(([v,l]) => <option key={v} value={v}>{l}</option>)}
            </select>
          ))}
          <input type="date" value={fromDate} onChange={e=>setFromDate(e.target.value)} style={selStyle} placeholder="Desde"/>
          <input type="date" value={toDate}   onChange={e=>setToDate(e.target.value)}   style={selStyle} placeholder="Hasta"/>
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
                  <div style={{ fontSize:11, color:"var(--muted)", marginTop:2 }}>{tx.date}</div>
                </div>
                {/* Amount */}
                <div style={{ fontWeight:900, fontSize:15, color:C.text, flexShrink:0, textAlign:"right" }}>
                  {tx.type==="expense"?"-":"+"}{fmtCurrency(tx.amount)}
                </div>
                {/* Actions */}
                <div style={{ display:"flex", flexDirection:"column", gap:4, flexShrink:0 }}>
                  <button onClick={() => setEditingTx(tx)} style={{
                    padding:"5px 6px", borderRadius:8, border:"none", cursor:"pointer",
                    background:"transparent", color:"var(--muted)", display:"flex",
                  }}>
                    <Ic n="edit" size={14}/>
                  </button>
                  <button onClick={() => dispatch({ type:"DELETE_TX", payload:tx.id })} style={{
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
    const parsed = parseFloat(tAmount);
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
          {[["Nombre","text",tName,setTName,"Ej: Netflix"],["Monto","number",tAmount,setTAmount,"0"],["Categoría","text",tCat,setTCat,"Ej: Servicios"]].map(([lbl,tp,val,setter,ph])=>(
            <div key={lbl}>
              <div style={{ fontSize:11,fontWeight:700,letterSpacing:"0.08em",textTransform:"uppercase",color:"var(--muted)",marginBottom:8 }}>{lbl}</div>
              <input type={tp} value={val} onChange={e=>{setter(e.target.value);setTError("");}} placeholder={ph} style={inputStyle}/>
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

function Settings({ state, dispatch }) {
  const [newExpCat,  setNewExpCat]  = useState("");
  const [newIncCat,  setNewIncCat]  = useState("");
  const [newAccName, setNewAccName] = useState("");
  const [newAccClr,  setNewAccClr]  = useState("#7c6af7");

  const inputStyle = {
    flex:1, padding:"9px 12px", background:"var(--surface)",
    border:"1.5px solid var(--border)", borderRadius:10,
    color:"var(--text)", fontSize:13, fontFamily:"inherit", outline:"none",
  };

  const addCat = (kind) => {
    const val = kind==="expense" ? newExpCat : newIncCat;
    if (!val.trim()) return;
    dispatch({ type:"ADD_CAT", payload:{ kind, name:val.trim() }});
    kind==="expense" ? setNewExpCat("") : setNewIncCat("");
  };

  const addAcc = () => {
    if (!newAccName.trim()) return;
    dispatch({ type:"ADD_ACCOUNT", payload:{ id:genId(), name:newAccName.trim(), color:newAccClr }});
    setNewAccName(""); setNewAccClr("#7c6af7");
  };

  const CatBlock = ({ kind, label, cats, newVal, setNew }) => (
    <div style={{ background:"var(--card)", border:"1px solid var(--border)", borderRadius:16, padding:18 }}>
      <div style={{ fontWeight:800, fontSize:14, color:"var(--text)", marginBottom:14 }}>
        <span style={{
          display:"inline-block", width:8, height:8, borderRadius:2, marginRight:8,
          background: kind==="expense" ? PALETTE.expense.solid : PALETTE.income.solid,
        }}/>
        {label}
      </div>
      <div style={{ display:"flex", gap:8, marginBottom:12 }}>
        <input value={newVal} onChange={e=>setNew(e.target.value)}
          onKeyDown={e => e.key==="Enter" && (e.preventDefault(), addCat(kind))}
          placeholder="Nueva categoría…" style={inputStyle}/>
        <button onClick={()=>addCat(kind)} style={{
          padding:"9px 14px", borderRadius:10, border:"none",
          background:PALETTE.accent, color:"#fff", cursor:"pointer",
          display:"flex", alignItems:"center",
        }}><Ic n="plus" size={16}/></button>
      </div>
      <div style={{ display:"flex", flexWrap:"wrap", gap:8 }}>
        {cats.map(c => (
          <div key={c} style={{
            display:"flex", alignItems:"center", gap:6,
            padding:"5px 10px 5px 14px", borderRadius:20,
            background:"var(--surface)", border:"1px solid var(--border)",
          }}>
            <span style={{ fontSize:13, color:"var(--text)" }}>{c}</span>
            <button onClick={() => dispatch({ type:"DEL_CAT", payload:{ kind, name:c }})} style={{
              padding:2, border:"none", background:"none", cursor:"pointer", color:"var(--muted)",
              display:"flex", lineHeight:1,
            }}><Ic n="x" size={12}/></button>
          </div>
        ))}
      </div>
    </div>
  );

  return (
    <div style={{ display:"flex", flexDirection:"column", gap:16 }}>
      <CatBlock kind="expense" label="Categorías de Gastos"   cats={state.expenseCategories} newVal={newExpCat} setNew={setNewExpCat}/>
      <CatBlock kind="income"  label="Categorías de Ingresos" cats={state.incomeCategories}  newVal={newIncCat} setNew={setNewIncCat}/>

      {/* Accounts */}
      <div style={{ background:"var(--card)", border:"1px solid var(--border)", borderRadius:16, padding:18 }}>
        <div style={{ fontWeight:800, fontSize:14, color:"var(--text)", marginBottom:14 }}>Cuentas</div>
        <div style={{ display:"flex", gap:8, marginBottom:14 }}>
          <input value={newAccName} onChange={e=>setNewAccName(e.target.value)}
            onKeyDown={e => e.key==="Enter" && (e.preventDefault(), addAcc())}
            placeholder="Nombre de cuenta…" style={inputStyle}/>
          <input type="color" value={newAccClr} onChange={e=>setNewAccClr(e.target.value)} style={{
            width:40, height:38, borderRadius:10, border:"1.5px solid var(--border)",
            cursor:"pointer", background:"var(--surface)", padding:4,
          }}/>
          <button onClick={addAcc} style={{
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
              {state.accounts.length > 1 && (
                <button onClick={() => dispatch({ type:"DEL_ACCOUNT", payload:a.id })} style={{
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
      <button onClick={() => setOpen(o => !o)} style={{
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
  { id:"dashboard", label:"Inicio",       icon:"chart"    },
  { id:"history",   label:"Historial",    icon:"list"     },
  { id:"templates", label:"Plantillas",   icon:"repeat"   },
  { id:"settings",  label:"Config",       icon:"settings" },
];

/* ═══════════════════════════════════════════════
   ROOT APP
═══════════════════════════════════════════════ */

export default function App() {
  const [state, dispatch] = useReducer(reducer, null, loadState);
  const [tab,        setTab]        = useState("dashboard");
  const [txModal,    setTxModal]    = useState(null); // "expense" | "income" | null
  const [filterAccId, setFilterAccId] = useState("all");

  // Apply dark mode to :root
  useEffect(() => {
    const root = document.documentElement;
    if (state.darkMode) {
      root.style.setProperty("--bg",      "#09090f");
      root.style.setProperty("--card",    "#111119");
      root.style.setProperty("--surface", "#18181f");
      root.style.setProperty("--border",  "#252530");
      root.style.setProperty("--text",    "#f0f0f8");
      root.style.setProperty("--muted",   "#5a5a7a");
    } else {
      root.style.setProperty("--bg",      "#f5f5fa");
      root.style.setProperty("--card",    "#ffffff");
      root.style.setProperty("--surface", "#f0f0f7");
      root.style.setProperty("--border",  "#e0e0ee");
      root.style.setProperty("--text",    "#0d0d18");
      root.style.setProperty("--muted",   "#888899");
    }
  }, [state.darkMode]);

  const accentFilter = filterAccId === "all" ? null : filterAccId;

  // Quick balance for header
  const balance = useMemo(() => {
    const txs = accentFilter
      ? state.transactions.filter(t => t.accountId === accentFilter)
      : state.transactions;
    const inc = txs.filter(t=>t.type==="income" ).reduce((s,t)=>s+t.amount,0);
    const exp = txs.filter(t=>t.type==="expense").reduce((s,t)=>s+t.amount,0);
    return inc - exp;
  }, [state.transactions, accentFilter]);

  return (
    <>
      <style>{`
        @import url('https://fonts.googleapis.com/css2?family=Sora:wght@400;500;600;700;800;900&display=swap');
        *, *::before, *::after { box-sizing: border-box; margin: 0; padding: 0; }
        :root { font-family: 'Sora', sans-serif; }
        body { background: var(--bg); color: var(--text); min-height: 100dvh; -webkit-font-smoothing: antialiased; }
        input, select, button { font-family: 'Sora', sans-serif; }
        input[type=date]::-webkit-calendar-picker-indicator { filter: invert(0.5); cursor: pointer; }
        ::-webkit-scrollbar { width: 4px; }
        ::-webkit-scrollbar-track { background: transparent; }
        ::-webkit-scrollbar-thumb { background: var(--border); border-radius: 4px; }
        select option { background: var(--card); color: var(--text); }
      `}</style>

      {/* ── HEADER ── */}
      <header style={{
        position:"sticky", top:0, zIndex:50,
        background:"var(--card)", borderBottom:"1px solid var(--border)",
        backdropFilter:"blur(12px)",
      }}>
        <div style={{
          maxWidth:640, margin:"0 auto", padding:"12px 16px",
          display:"flex", alignItems:"center", justifyContent:"space-between", gap:12,
        }}>
          {/* Logo */}
          <div style={{ display:"flex", alignItems:"center", gap:8 }}>
            <div style={{
              width:34, height:34, borderRadius:10,
              background:PALETTE.accent, display:"flex", alignItems:"center", justifyContent:"center",
              boxShadow:`0 4px 12px ${PALETTE.accent}50`,
            }}>
              <Ic n="wallet" size={18} style={{ color:"#fff" }}/>
            </div>
            <div>
              <div style={{ fontWeight:900, fontSize:16, color:"var(--text)", lineHeight:1 }}>FinFlow</div>
              <div style={{
                fontSize:11, fontWeight:700,
                color: balance >= 0 ? PALETTE.income.text : PALETTE.expense.text,
              }}>
                {fmtCurrency(balance)}
              </div>
            </div>
          </div>

          {/* Controls */}
          <div style={{ display:"flex", gap:8, alignItems:"center" }}>
            <select value={filterAccId} onChange={e => setFilterAccId(e.target.value)} style={{
              padding:"6px 10px", background:"var(--surface)",
              border:"1.5px solid var(--border)", borderRadius:10,
              color:"var(--text)", fontSize:12, fontFamily:"inherit", outline:"none",
            }}>
              <option value="all">Todas</option>
              {state.accounts.map(a => <option key={a.id} value={a.id}>{a.name}</option>)}
            </select>
            <button onClick={() => dispatch({ type:"TOGGLE_DARK" })} style={{
              padding:"7px 8px", borderRadius:10, border:"none",
              background:"var(--surface)", color:"var(--muted)", cursor:"pointer",
              display:"flex", alignItems:"center",
            }}>
              <Ic n={state.darkMode ? "sun" : "moon"} size={16}/>
            </button>
          </div>
        </div>
      </header>

      {/* ── CONTENT ── */}
      <main style={{ maxWidth:640, margin:"0 auto", padding:"20px 16px 100px" }}>
        {tab === "dashboard" && <Dashboard state={state} filterAccountId={accentFilter}/>}
        {tab === "history"   && <History   state={state} dispatch={dispatch}/>}
        {tab === "templates" && <Templates state={state} dispatch={dispatch}/>}
        {tab === "settings"  && <Settings  state={state} dispatch={dispatch}/>}
      </main>

      {/* ── FAB ── */}
      <FAB
        onExpense={() => setTxModal("expense")}
        onIncome={()  => setTxModal("income")}
      />

      {/* ── BOTTOM NAV ── */}
      <nav style={{
        position:"fixed", bottom:0, left:0, right:0, zIndex:50,
        background:"var(--card)", borderTop:"1px solid var(--border)",
      }}>
        <div style={{ maxWidth:640, margin:"0 auto", display:"flex" }}>
          {TABS.map(t => {
            const active = tab === t.id;
            return (
              <button key={t.id} onClick={() => setTab(t.id)} style={{
                flex:1, display:"flex", flexDirection:"column", alignItems:"center",
                padding:"10px 0 8px", gap:3, border:"none", cursor:"pointer",
                background:"transparent", fontFamily:"inherit",
                color: active ? PALETTE.accent : "var(--muted)",
                transition:"color 0.15s",
              }}>
                <Ic n={t.icon} size={20}/>
                <span style={{ fontSize:9, fontWeight:700, letterSpacing:"0.04em", textTransform:"uppercase" }}>
                  {t.label}
                </span>
                {active && (
                  <div style={{ width:20, height:3, borderRadius:2, background:PALETTE.accent, marginTop:1 }}/>
                )}
              </button>
            );
          })}
        </div>
      </nav>

      {/* ── MODALS ── */}
      <Modal open={txModal === "expense"} onClose={() => setTxModal(null)} title="Nuevo Gasto">
        <TransactionForm
          initialType="expense"
          state={state}
          dispatch={dispatch}
          onClose={() => setTxModal(null)}
        />
      </Modal>
      <Modal open={txModal === "income"} onClose={() => setTxModal(null)} title="Nuevo Ingreso">
        <TransactionForm
          initialType="income"
          state={state}
          dispatch={dispatch}
          onClose={() => setTxModal(null)}
        />
      </Modal>
    </>
  );
}