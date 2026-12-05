import { useId, useRef, useState } from "react";

export default function RecordDialog({ title, buttonLabel, onOpen, onSave, children }) {
  const dialog = useRef(null);
  const trigger = useRef(null);
  const form = useRef(null);
  const saving = useRef(false);
  const titleId = useId();
  const [pending, setPending] = useState(false);
  const [error, setError] = useState("");
  async function submit(event) {
    event.preventDefault();
    if (saving.current) return;
    const values = Object.fromEntries(new FormData(event.currentTarget));
    saving.current = true;
    setPending(true);
    setError("");
    try {
      await onSave(values);
      dialog.current.close();
    } catch (failure) {
      setError(failure.message);
    } finally {
      saving.current = false;
      setPending(false);
    }
  }
  return <>
    <button type="button" className="check-button secondary-button record-button"
      aria-haspopup="dialog" ref={trigger} onClick={() => {
        form.current.reset();
        onOpen?.();
        setError("");
        dialog.current.showModal();
        form.current.querySelector("[data-first]")?.focus();
      }}>{buttonLabel}</button>
    <dialog className="launch-dialog" ref={dialog} aria-labelledby={titleId}
      onCancel={event => { if (saving.current) event.preventDefault(); }}
      onClose={() => trigger.current?.focus()}>
      <div className="dialog-heading"><h2 id={titleId}>{title}</h2></div>
      <form className="record-form" ref={form} onSubmit={submit}>
        {children}
        {error && <p role="alert" className="meta">{error}</p>}
        <div className="local-actions">
          <button type="submit" className="check-button primary-button" disabled={pending}>保存</button>
          <button type="button" className="check-button secondary-button" disabled={pending}
            onClick={() => dialog.current.close()}>閉じる</button>
        </div>
      </form>
    </dialog>
  </>;
}

export async function saveRecord(product, data) {
  const res = await fetch("/api/records/" + product, {
    method: "POST",
    headers: {"Content-Type": "application/json"},
    body: JSON.stringify(data),
  });
  if (res.status === 400 || res.status === 409) {
    const failure = await res.json().catch(() => ({}));
    throw new Error(failure.message || "入力を確認してください");
  }
  if (!res.ok) throw new Error("保存できませんでした");
  return res.json();
}
