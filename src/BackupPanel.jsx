import { useId, useRef, useState } from "react";
import { backupCounts, makeBackup, MAX_BACKUP_BYTES, parseBackup } from "./backup.js";
import { todayISO } from "./finance.js";

const muted = { color: "var(--muted)", margin: 0, fontSize: ".86rem" };
const spaced = { display: "grid", gap: 12 };
const actions = { display: "flex", flexWrap: "wrap", gap: 8 };

export default function BackupPanel({ state, dispatch, onRestore }) {
  const id = useId();
  const fileInput = useRef(null);
  const readSequence = useRef(0);
  const [loading, setLoading] = useState(false);
  const [preview, setPreview] = useState(null);
  const [confirmed, setConfirmed] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");

  function download() {
    setError("");
    try {
      const url = URL.createObjectURL(new Blob([makeBackup(state)], { type: "application/json" }));
      const link = document.createElement("a");
      link.href = url;
      link.download = `finflow-copia-${todayISO()}.json`;
      document.body.appendChild(link);
      link.click();
      link.remove();
      setTimeout(() => URL.revokeObjectURL(url), 5000);
    } catch (failure) {
      setError(failure instanceof Error ? failure.message : "No se pudo preparar la copia para descargar.");
    }
  }

  async function readFile(event) {
    const file = event.target.files?.[0];
    event.target.value = "";
    if (!file) return;
    const current = ++readSequence.current;
    setPreview(null);
    setConfirmed(false);
    setError("");
    setNotice("");
    setLoading(true);
    try {
      if (file.size > MAX_BACKUP_BYTES) throw new Error("La copia supera los 12 MB permitidos.");
      const data = parseBackup(await file.text());
      if (current === readSequence.current) setPreview({ data, name: file.name });
    } catch (failure) {
      if (current === readSequence.current) {
        setError(failure instanceof Error ? failure.message : "No se pudo leer la copia.");
      }
    } finally {
      if (current === readSequence.current) setLoading(false);
    }
  }

  function cancel() {
    readSequence.current += 1;
    setLoading(false);
    setPreview(null);
    setConfirmed(false);
    setError("");
  }

  function restore() {
    if (!confirmed || !preview) return;
    if (onRestore) {
      try {
        if (onRestore(preview.data) !== true) throw new Error("No se pudo guardar la copia en este navegador. Tus datos anteriores no se cambiaron.");
      } catch (failure) {
        setError(failure instanceof Error ? failure.message : "No se pudo restaurar la copia.");
        return;
      }
    } else {
      dispatch({ type: "RESTORE_BACKUP", payload: preview.data });
    }
    cancel();
    setNotice("Se restauró la copia.");
  }

  return (
    <section className="ff-panel" aria-labelledby={id} style={spaced}>
      <div>
        <h2 id={id}>Copia de seguridad</h2>
        <p style={{ ...muted, marginTop: 5 }}>Guardá tus datos en un archivo para recuperarlos en otro navegador o dispositivo. No se suben a ningún servidor.</p>
      </div>
      <div style={actions}>
        <button type="button" className="ff-button" onClick={download}>Descargar copia actual</button>
        <button type="button" className="ff-button secondary" onClick={() => fileInput.current?.click()}>Elegir copia para restaurar</button>
        <input ref={fileInput} type="file" accept=".json,application/json" onChange={readFile} hidden />
      </div>
      <p style={muted}>El archivo contiene tus datos financieros sin cifrar. Guardalo en un lugar privado.</p>
      {loading && <p role="status" style={muted}>Revisando la copia…</p>}
      {error && <p role="alert" style={{ ...muted, color: "var(--negative)" }}>{error}</p>}
      {notice && <p role="status" style={{ ...muted, color: "var(--positive)" }}>{notice}</p>}
      {preview && (
        <div style={{ ...spaced, padding: 12, borderRadius: 12, border: "1px solid var(--border)", background: "var(--surface)" }}>
          <strong style={{ overflowWrap: "anywhere" }}>Vista previa de {preview.name}</strong>
          <dl style={{ display: "grid", gridTemplateColumns: "minmax(0,1fr) minmax(0,1fr)", gap: 8, margin: 0 }}>
            {backupCounts(preview.data).map(([name, count]) => (
              <div key={name} style={{ display: "flex", justifyContent: "space-between", flexWrap: "wrap", gap: 5, paddingRight: 8, fontSize: ".84rem" }}>
                <dt>{name}</dt><dd style={{ margin: 0, fontWeight: 700 }}>{count}</dd>
              </div>
            ))}
          </dl>
          <p style={muted}>Restaurar reemplaza los datos que tenés en Finflow; no los combina. Si querés conservarlos, descargá la copia actual primero.</p>
          <label style={{ display: "flex", gap: 8, alignItems: "start", fontSize: ".86rem" }}>
            <input type="checkbox" checked={confirmed} onChange={event => setConfirmed(event.target.checked)} />
            Entiendo que se reemplazarán los datos actuales.
          </label>
          <div style={actions}>
            <button type="button" className="ff-button" style={confirmed ? undefined : { opacity: .65 }} disabled={!confirmed} onClick={restore}>Restaurar y reemplazar</button>
            <button type="button" className="ff-button secondary" onClick={cancel}>Cancelar restauración</button>
          </div>
        </div>
      )}
    </section>
  );
}
