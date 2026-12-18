import { useEffect, useRef } from "react";

// A confirmation box using the HTML <dialog> element, for actions that need a
// second "are you sure?" (deactivating and deleting accounts, deleting your
// own question or answer on the Expert Advice board):
//
//   <ConfirmDialog open={asking} title="Delete Logan?" message="..."
//     confirmLabel="Delete account" busy={busy} error={error}
//     onConfirm={deleteIt} onCancel={() => setAsking(false)} />
//
// showModal() opens it on top of the page: everything behind it is greyed out
// and can't be clicked, and the keyboard stays inside the box. The Cancel
// button gets the focus first, so pressing Enter by accident does nothing
// harmful. Esc works like Cancel.
function ConfirmDialog({ open, title, message, confirmLabel, busy, error, onConfirm, onCancel }) {
  const dialogRef = useRef(null);

  // A <dialog> is opened and closed with its own methods (showModal, close),
  // not with a prop, so this keeps it in step with `open`.
  useEffect(() => {
    const dialog = dialogRef.current;
    if (open && !dialog.open) dialog.showModal();
    if (!open && dialog.open) dialog.close();
  }, [open]);

  function handleEscape(e) {
    // Esc fires the dialog's "cancel" event. preventDefault stops the browser
    // closing it by itself, so `open` stays the only thing that opens and
    // closes it. While a request is running, Esc does nothing.
    e.preventDefault();
    if (!busy) onCancel();
  }

  return (
    <dialog
      ref={dialogRef}
      className="confirm-dialog"
      aria-labelledby="confirm-dialog-title"
      onCancel={handleEscape}
    >
      <h3 id="confirm-dialog-title">{title}</h3>
      <p>{message}</p>
      {error && <p className="error-message">{error}</p>}
      <div className="dialog-buttons">
        <button type="button" className="btn btn-secondary" disabled={busy} onClick={onCancel}>
          Cancel
        </button>
        <button type="button" className="btn btn-danger" disabled={busy} onClick={onConfirm}>
          {busy ? "Working..." : confirmLabel}
        </button>
      </div>
    </dialog>
  );
}

export default ConfirmDialog;
