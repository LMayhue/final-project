import { useApiData } from "../hooks/useApiData";
import { ROLES, ROLE_LABELS, ACCOUNT_TYPES, ACCOUNT_TYPE_LABELS } from "../utils/accounts";

// The fields an admin sets when creating or editing an account: phone,
// email, role, account type (customers only) and language. Used inside the
// New account form and the account page's details form.
//
// values:   { phone, email, role, account_type, language_id }, all strings
//           (see accountToForm in utils/accounts.js)
// onChange: onChange(field, value) changes one of them
// lockRole: true on the admin's own account, whose role can't change
function AccountFields({ values, onChange, lockRole }) {
  // The language menu's choices. Until they load, only "No preference" shows.
  const { data } = useApiData("/api/languages");
  const languages = data ? data.languages : [];

  return (
    <>
      <div className="form-row">
        <div className="form-group">
          <label htmlFor="account-phone">Phone number</label>
          <input
            id="account-phone"
            type="tel"
            autoComplete="off"
            placeholder="(555) 123-4567"
            value={values.phone}
            onChange={(e) => onChange("phone", e.target.value)}
            required
          />
        </div>
        <div className="form-group">
          <label htmlFor="account-email">Email (optional)</label>
          <input
            id="account-email"
            type="email"
            autoComplete="off"
            value={values.email}
            onChange={(e) => onChange("email", e.target.value)}
          />
        </div>
      </div>

      <div className="form-row">
        <div className="form-group">
          <label htmlFor="account-role">Role</label>
          <select
            id="account-role"
            value={values.role}
            disabled={lockRole}
            onChange={(e) => onChange("role", e.target.value)}
          >
            {ROLES.map((role) => (
              <option key={role} value={role}>
                {ROLE_LABELS[role]}
              </option>
            ))}
          </select>
          {lockRole && (
            <span className="hint">You can't change the role of your own account.</span>
          )}
        </div>

        {/* Employees and admins have no account type. */}
        {values.role === "customer" && (
          <div className="form-group">
            <label htmlFor="account-type">Account type</label>
            <select
              id="account-type"
              value={values.account_type}
              onChange={(e) => onChange("account_type", e.target.value)}
            >
              {/* Shown when an employee or admin is being changed to a customer. */}
              {!values.account_type && <option value="">Choose a type</option>}
              {ACCOUNT_TYPES.map((type) => (
                <option key={type} value={type}>
                  {ACCOUNT_TYPE_LABELS[type]}
                </option>
              ))}
            </select>
            <span className="hint">
              Business and city only after the store has verified them.
            </span>
          </div>
        )}

        <div className="form-group">
          <label htmlFor="account-language">Language</label>
          <select
            id="account-language"
            value={values.language_id}
            onChange={(e) => onChange("language_id", e.target.value)}
          >
            <option value="">No preference</option>
            {languages.map((language) => (
              <option key={language.id} value={language.id}>
                {language.name}
              </option>
            ))}
          </select>
        </div>
      </div>
    </>
  );
}

export default AccountFields;
