// "New password" and "Type it again" boxes, for creating an account and for
// resetting a password. The admin has to tell the customer the password, so
// typing it twice catches typos. The parent page keeps both values and checks
// them with passwordProblem() (utils/accounts.js) before sending.
// idPrefix keeps the input ids unique if a page has more than one of these.
function NewPasswordFields({ idPrefix, password, confirm, onPasswordChange, onConfirmChange }) {
  return (
    <div className="form-row">
      <div className="form-group">
        <label htmlFor={`${idPrefix}-password`}>New password</label>
        <input
          id={`${idPrefix}-password`}
          type="password"
          autoComplete="new-password"
          value={password}
          onChange={(e) => onPasswordChange(e.target.value)}
          required
        />
      </div>
      <div className="form-group">
        <label htmlFor={`${idPrefix}-confirm`}>Type it again</label>
        <input
          id={`${idPrefix}-confirm`}
          type="password"
          autoComplete="new-password"
          value={confirm}
          onChange={(e) => onConfirmChange(e.target.value)}
          required
        />
      </div>
    </div>
  );
}

export default NewPasswordFields;
