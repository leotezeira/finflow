import { useMemo, useState } from "react";
import {
  Bar, BarChart, CartesianGrid, Cell, Pie, PieChart, ResponsiveContainer,
  Tooltip, XAxis, YAxis,
} from "recharts";
import { accountSummary, categoryKey, cleanCategory, formatMoney } from "./finance.js";
import "./Dashboard.css";

const INCOME = "#13ad91";
const EXPENSE = "#e7799d";
const COLORS = ["#8b7bff", "#13ad91", "#e7799d", "#edb667", "#61a4ea", "#bd87e6", "#7fb672"];
const compactMoney = new Intl.NumberFormat("es-AR", { notation: "compact", maximumFractionDigits: 1 });
const monthLabel = new Intl.DateTimeFormat("es-AR", { month: "short", year: "2-digit" });
const dateLabel = new Intl.DateTimeFormat("es-AR", { day: "numeric", month: "short", year: "numeric" });
const percent = new Intl.NumberFormat("es-AR", { style: "percent", maximumFractionDigits: 1 });
const monthsAgo = (date, months) => new Date(date.getFullYear(), date.getMonth() - months, 1);
const monthKey = date => `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}`;
const cents = amount => Math.round(((Number(amount) || 0) + Number.EPSILON) * 100);
const amountOf = entries => entries.reduce((total, entry) => total + cents(entry.amount), 0) / 100;
const inScope = (accountId, filterAccountId) => !filterAccountId || filterAccountId === "all" || accountId === filterAccountId;

function formatDate(value) {
  const parts = /^([0-9]{4})-([0-9]{2})-([0-9]{2})$/.exec(value ?? "");
  if (!parts) return value || "Sin fecha";
  return dateLabel.format(new Date(Number(parts[1]), Number(parts[2]) - 1, Number(parts[3])));
}

function categoryTotals(expenses, categoryOf) {
  const grouped = new Map();
  for (const tx of expenses) {
    const name = categoryOf(tx);
    const entry = grouped.get(name) ?? { name, cents: 0, count: 0 };
    entry.cents += cents(tx.amount);
    entry.count += 1;
    grouped.set(name, entry);
  }
  return [...grouped.values()]
    .sort((a, b) => b.cents - a.cents || a.name.localeCompare(b.name, "es"))
    .map((entry, index) => ({ ...entry, value: entry.cents / 100, color: COLORS[index % COLORS.length] }));
}

function trendOf(transactions, now, period) {
  const monthAmounts = new Map();
  for (const tx of transactions) {
    const key = tx.date?.slice(0, 7);
    if (!key || !/^[0-9]{4}-(0[1-9]|1[0-2])$/.test(key)) continue;
    const row = monthAmounts.get(key) ?? { income: 0, expense: 0 };
    if (tx.type === "income" || tx.type === "expense") row[tx.type] += cents(tx.amount);
    monthAmounts.set(key, row);
  }
  if (!monthAmounts.size) return [];
  const last = [...monthAmounts.keys()].sort().at(-1);
  const endKey = period === "all" ? last : monthKey(now);
  const [year, month] = endKey.split("-").map(Number);
  const end = new Date(year, month - 1, 1);
  const count = period === "all" ? 6 : Number(period);
  return Array.from({ length: count }, (_, i) => {
    const date = monthsAgo(end, count - 1 - i);
    const key = monthKey(date);
    const { income = 0, expense = 0 } = monthAmounts.get(key) ?? {};
    return { key, label: monthLabel.format(date), income: income / 100, expense: expense / 100 };
  });
}

const tooltip = {
  contentStyle: { background: "var(--card)", border: "1px solid var(--border)", borderRadius: 10, color: "var(--text)" },
  labelStyle: { color: "var(--text)", fontWeight: 700 },
  itemStyle: { color: "var(--text)" },
  cursor: { fill: "var(--surface)", opacity: 0.7 },
};
const tick = { fill: "var(--muted)", fontSize: 11 };

export default function Dashboard({ state, filterAccountId, onOpenReserves, onOpenIncome, onOpenPlan }) {
  const [period, setPeriod] = useState("all");
  const [category, setCategory] = useState(null);
  const now = new Date();
  const start = period === "all" ? null : monthKey(monthsAgo(now, Number(period) - 1));
  const end = start ? monthKey(now) : null;
  const scoped = useMemo(
    () => state.transactions.filter(tx => inScope(tx.accountId, filterAccountId)),
    [state.transactions, filterAccountId],
  );
  const scopeId = filterAccountId === "all" ? null : filterAccountId;
  const { balance, reserved, available } = accountSummary(state, scopeId);
  const reservations = (state.reservations ?? []).filter(item => inScope(item.accountId, scopeId));
  const transactions = scoped.filter(tx => {
    if (!start) return true;
    const month = tx.date?.slice(0, 7);
    return month && month >= start && month <= end;
  });
  const income = transactions.filter(tx => tx.type === "income");
  const expenses = transactions.filter(tx => tx.type === "expense");
  const incomeTotal = amountOf(income);
  const expenseTotal = amountOf(expenses);
  const categoryNames = new Map();
  for (const name of state.expenseCategories) categoryNames.set(categoryKey(name), cleanCategory(name));
  for (const tx of expenses) {
    const key = categoryKey(tx.category ?? "");
    if (key && !categoryNames.has(key)) categoryNames.set(key, cleanCategory(tx.category));
  }
  const categoryOf = tx => categoryNames.get(categoryKey(tx.category ?? "")) || "Sin categoría";
  const categories = categoryTotals(expenses, categoryOf);
  const currentCategory = categories.find(item => item.name === category) ?? null;
  const trend = trendOf(transactions, now, period);
  const topCategories = categories.length > 7 ? [
    ...categories.slice(0, 6),
    { name: "Resto de categorías", value: categories.slice(6).reduce((sum, item) => sum + item.cents, 0) / 100, color: COLORS[6], grouped: true },
  ] : categories;
  const detail = expenses.filter(tx => !currentCategory || categoryOf(tx) === currentCategory.name)
    .sort((a, b) => (b.date ?? "").localeCompare(a.date ?? ""));
  const accountNames = new Map(state.accounts.map(account => [account.id, account.name]));
  const scopeName = filterAccountId && filterAccountId !== "all" ? accountNames.get(filterAccountId) : null;

  return (
    <div className="ff-dash">
      <section className="ff-dash-hero" aria-labelledby="ff-dash-title">
        <div>
          <p className="ff-dash-eyebrow">{scopeName || "Todas las cuentas"}</p>
          <h1 id="ff-dash-title">Resumen financiero</h1>
          <p className="ff-dash-intro">Separá lo que vas a gastar de lo que podés usar hoy.</p>
        </div>
        <div className="ff-dash-actions">
          <button className="ff-dash-primary" type="button" onClick={onOpenReserves}>Reservar dinero</button>
          <button className="ff-dash-secondary" type="button" onClick={onOpenIncome}>Ver ingresos</button>
          <button className="ff-dash-secondary" type="button" onClick={onOpenPlan}>Planificar este mes</button>
        </div>
      </section>

      <div className="ff-dash-balances" aria-label="Saldos actuales">
        <div className="ff-dash-stat ff-dash-stat-featured">
          <span>Disponible</span><strong className={available < 0 ? "ff-dash-negative" : ""}>{formatMoney(available)}</strong>
          <small>Saldo total menos reservas</small>
        </div>
        <div className="ff-dash-stat">
          <span>Reservado</span><strong>{formatMoney(reserved)}</strong>
          <small>{reservations.length === 1 ? "1 reserva" : `${reservations.length} reservas`}</small>
        </div>
        <div className="ff-dash-stat">
          <span>Saldo total</span><strong>{formatMoney(balance)}</strong>
          <small>{scopeName ? "Movimientos y transferencias" : "Ingresos menos gastos acumulados"}</small>
        </div>
      </div>

      <section className="ff-dash-card" aria-labelledby="ff-dash-trend">
        <div className="ff-dash-heading">
          <div>
            <h2 id="ff-dash-trend">Ingresos y gastos</h2>
            <p>{period === "all" ? "Totales del historial. El gráfico muestra hasta los últimos 6 meses de actividad." : "El filtro también se aplica al detalle por categoría."}</p>
          </div>
          <label className="ff-dash-field">
            <span>Período</span>
            <select aria-label="Período" value={period} onChange={event => setPeriod(event.target.value)}>
              <option value="all">Todo el historial</option>
              <option value="1">Este mes</option>
              <option value="3">Últimos 3 meses</option>
              <option value="6">Últimos 6 meses</option>
              <option value="12">Últimos 12 meses</option>
            </select>
          </label>
        </div>
        <div className="ff-dash-legend">
          <div><i style={{ "--series": INCOME }} />Ingresos <strong>{formatMoney(incomeTotal)}</strong></div>
          <div><i style={{ "--series": EXPENSE }} />Gastos <strong>{formatMoney(expenseTotal)}</strong></div>
        </div>
        {trend.length ? (
          <div className="ff-dash-chart">
            <ResponsiveContainer width="100%" height={230} minWidth={0} initialDimension={{ width: 480, height: 230 }}>
              <BarChart data={trend} margin={{ left: 0, right: 4, top: 12, bottom: 2 }} barGap={3}>
                <CartesianGrid vertical={false} stroke="var(--border)" strokeDasharray="4 4" />
                <XAxis dataKey="label" tick={tick} axisLine={false} tickLine={false} minTickGap={12} />
                <YAxis tick={tick} width={49} tickFormatter={value => compactMoney.format(value)} axisLine={false} tickLine={false} />
                <Tooltip {...tooltip} formatter={value => formatMoney(value)} />
                <Bar name="Ingresos" dataKey="income" fill={INCOME} radius={[5, 5, 0, 0]} maxBarSize={32} isAnimationActive={false} />
                <Bar name="Gastos" dataKey="expense" fill={EXPENSE} radius={[5, 5, 0, 0]} maxBarSize={32} isAnimationActive={false} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        ) : <p className="ff-dash-empty">No hay movimientos para este período.</p>}
      </section>

      <section className="ff-dash-card" aria-labelledby="ff-dash-category">
        <div className="ff-dash-heading">
          <div>
            <h2 id="ff-dash-category">Gastos por categoría</h2>
            <p>Elegí una categoría para ver sus movimientos.</p>
          </div>
          <label className="ff-dash-field">
            <span>Categoría</span>
            <select aria-label="Categoría" value={currentCategory?.name ?? ""} onChange={event => setCategory(event.target.value || null)} disabled={!categories.length}>
              <option value="">Todas las categorías</option>
              {categories.map(item => <option key={item.name} value={item.name}>{item.name}</option>)}
            </select>
          </label>
        </div>
        {categories.length ? (
          <>
            <div className="ff-dash-breakdown">
              <div className="ff-dash-donut">
                <ResponsiveContainer width="100%" height={202} minWidth={0} initialDimension={{ width: 238, height: 202 }}>
                  <PieChart>
                    <Pie data={topCategories} dataKey="value" nameKey="name" innerRadius={58} outerRadius={83} paddingAngle={topCategories.length > 1 ? 3 : 0} stroke="none" isAnimationActive={false}
                      onClick={(_, index) => {
                        const item = topCategories[index];
                        if (item && !item.grouped) setCategory(currentCategory?.name === item.name ? null : item.name);
                      }}>
                      {topCategories.map(item => <Cell key={item.grouped ? "grupo-restante" : `categoría-${item.name}`} fill={item.color} cursor={item.grouped ? undefined : "pointer"} />)}
                    </Pie>
                    <Tooltip {...tooltip} formatter={value => formatMoney(value)} />
                  </PieChart>
                </ResponsiveContainer>
                <div className="ff-dash-donut-label"><span>Total gastos</span><strong>{formatMoney(expenseTotal)}</strong></div>
              </div>
              <div className="ff-dash-category-list" role="group" aria-label="Seleccionar categoría de gastos">
                {categories.map(item => {
                  const share = expenseTotal > 0 ? item.value / expenseTotal : 0;
                  return (
                    <button key={item.name} type="button" aria-pressed={currentCategory?.name === item.name} onClick={() => setCategory(currentCategory?.name === item.name ? null : item.name)} className="ff-dash-category-button">
                      <i style={{ "--series": item.color }} />
                      <span>{item.name}</span>
                      <small>{percent.format(share)}</small>
                      <strong>{formatMoney(item.value)}</strong>
                    </button>
                  );
                })}
              </div>
            </div>
            <div className="ff-dash-detail">
              <div className="ff-dash-heading">
                <div>
                  <h3>{currentCategory ? currentCategory.name : "Detalle de gastos"}</h3>
                  <p>{detail.length === 1 ? "1 movimiento" : `${detail.length} movimientos`}</p>
                </div>
                <strong>{formatMoney(currentCategory?.value ?? expenseTotal)}</strong>
              </div>
              <ul className="ff-dash-transactions">
                {detail.map(tx => (
                  <li key={tx.id}>
                    <div><strong>{tx.description?.trim() || categoryOf(tx)}</strong><p>{[formatDate(tx.date), accountNames.get(tx.accountId), categoryOf(tx)].filter(Boolean).join(" · ")}</p></div>
                    <strong>{formatMoney(tx.amount)}</strong>
                  </li>
                ))}
              </ul>
            </div>
          </>
        ) : <p className="ff-dash-empty">Todavía no hay gastos para mostrar en este período.</p>}
      </section>
    </div>
  );
}
