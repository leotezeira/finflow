import { useId, useState } from 'react';
import { categoryField, categoryInUse, categoryKey, cleanCategory } from './finance.js';

export default function CategorySettings({ kind, state, dispatch }) {
  const [value, setValue] = useState('');
  const [editing, setEditing] = useState(null);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const inputId = useId();
  const cats = state[categoryField(kind)];
  const title = kind === 'expense' ? 'Categorías de gastos' : 'Categorías de ingresos';
  const clear = () => { setEditing(null); setValue(''); setError(''); };
  function submit(event) {
    event.preventDefault();
    setNotice('');
    const name = cleanCategory(value);
    if (!name) return setError('Escribí un nombre para la categoría.');
    if (cats.some(cat => categoryKey(cat) === categoryKey(name) && (editing === null || categoryKey(cat) !== categoryKey(editing)))) {
      return setError('Ya existe una categoría con ese nombre.');
    }
    dispatch(editing ? { type:'RENAME_CAT', payload:{ kind, previous:editing, name } } : { type:'ADD_CAT', payload:{ kind, name } });
    setNotice(editing ? `Se actualizó «${name}».` : `Se agregó «${name}».`);
    clear();
  }
  return <section className="ff-panel" aria-labelledby={`${inputId}-title`}>
    <h2 id={`${inputId}-title`}>{title}</h2>
    <p>Podés renombrarlas sin perder los movimientos asociados.</p>
    <form className="ff-category-form" onSubmit={submit}>
      <label htmlFor={inputId}>{editing ? `Renombrar «${editing}»` : 'Nueva categoría'}</label>
      <div className="ff-category-input">
        <input id={inputId} className="ff-input" value={value} maxLength={60} onChange={e => { setValue(e.target.value); setError(''); setNotice(''); }} placeholder="Ej.: Compras del mes" />
        <button className="ff-button" type="submit">{editing ? 'Guardar' : 'Agregar'}</button>
        {editing && <button className="ff-button secondary" type="button" onClick={clear}>Cancelar</button>}
      </div>
      {error && <small className="ff-error" role="alert">{error}</small>}
      {notice && <small role="status">{notice}</small>}
    </form>
    <ul className="ff-categories">
      {cats.map((cat, index) => {
        const inUse = categoryInUse(state, kind, cat);
        return <li key={`${cat}-${index}`}>
          <span>{cat}</span>
          <button type="button" aria-label={`Renombrar ${cat}`} onClick={() => { setEditing(cat); setValue(cat); setError(''); setNotice(''); document.getElementById(inputId)?.focus(); }}>Editar</button>
          {!inUse && <button type="button" aria-label={`Quitar ${cat}`} onClick={() => { dispatch({ type:'DEL_CAT', payload:{ kind, name:cat } }); if (editing === cat) clear(); setNotice(`Se quitó «${cat}».`); }}>Quitar</button>}
        </li>;
      })}
    </ul>
  </section>;
}
