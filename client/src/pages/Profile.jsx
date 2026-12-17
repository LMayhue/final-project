import { useState, useEffect } from "react";
import { useAuth } from "../hooks/useAuth";
import { useRequireUser } from "../hooks/useRequireUser";
import { useApiData } from "../hooks/useApiData";
import { api } from "../utils/api";
import { roleLabel, passwordProblem } from "../utils/accounts";
import { formatPhone } from "../utils/phone";
import { formatDateTime } from "../utils/dates";
import NewPasswordFields from "../components/NewPasswordFields";

// /profile: your own account, for any logged-in user. Two sections:
//   Your details - customers edit their phone, email and language and press
//                  Save at the bottom. Employees' and admins' details are
//                  managed by an admin, so they're only shown here.
//   Password     - anyone changes their own password by typing the current
//                  one. Afterwards every device is logged out, this one too.
// The username, role and account type are shown but never editable: the
// server refuses to change them from this page.
function Profile() {
  const user = useRequireUser();
  if (!user) return null; // being sent to the login page
  return <ProfilePage />;
}

function ProfilePage() {
  const [profile, setProfile] = useState(null);
  const [loadError, setLoadError] = useState("");

  useEffect(() => {
    let ignore = false;
    api("/api/profile")
      .then((data) => {
        if (!ignore) setProfile(data.profile);
      })
      .catch((err) => {
        if (!ignore) setLoadError(err.message);
      });
    return () => {
      ignore = true;
    };
  }, []);

  if (loadError) return <p className="error-message">{loadError}</p>;
  if (!profile) return <p>Loading your profile...</p>;

  return (
    <div className="account-page">
      <h2>Your profile</h2>

      <dl className="account-facts">
        <div>
          <dt>Username</dt>
          <dd>{profile.username}</dd>
        </div>
        <div>
          <dt>Account</dt>
          <dd>{roleLabel(profile)}</dd>
        </div>
        <div>
          <dt>Member since</dt>
          <dd>{formatDateTime(profile.created_at)}</dd>
        </div>
      </dl>

      {profile.role === "customer" ? (
        <DetailsForm profile={profile} onSaved={setProfile} />
      ) : (
        <StaffDetails profile={profile} />
      )}
      <PasswordForm />
    </div>
  );
}

// A profile from the API -> the strings the inputs hold (null becomes "").
function profileToForm(profile) {
  return {
    phone: formatPhone(profile.phone),
    email: profile.email || "",
    language_id: profile.language_id ? String(profile.language_id) : "",
  };
}

// Customers: phone, email and language, with one Save button at the bottom
// that sends all three.
function DetailsForm({ profile, onSaved }) {
  const [form, setForm] = useState(() => profileToForm(profile));
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");
  const [saving, setSaving] = useState(false);

  // The language menu's choices. Until they load, only "No preference" shows.
  const { data } = useApiData("/api/languages");
  const languages = data ? data.languages : [];

  function updateField(field, value) {
    setForm({ ...form, [field]: value });
    setMessage(""); // "Saved." no longer describes what's in the form
  }

  async function handleSubmit(e) {
    e.preventDefault();
    setError("");
    setMessage("");
    setSaving(true);
    try {
      const data = await api("/api/profile", {
        method: "PATCH",
        body: {
          phone: form.phone,
          email: form.email,
          language_id: form.language_id ? Number(form.language_id) : null,
        },
      });
      onSaved(data.profile);
      setForm(profileToForm(data.profile)); // shows the phone as the server saved it
      setMessage("Your changes are saved.");
    } catch (err) {
      setError(err.message);
    } finally {
      setSaving(false);
    }
  }

  return (
    <form className="account-section" onSubmit={handleSubmit}>
      <h3>Your details</h3>
      <p className="hint">The store uses these to tell you when your order is ready.</p>

      <div className="form-row">
        <div className="form-group">
          <label htmlFor="profile-phone">Phone number</label>
          <input
            id="profile-phone"
            type="tel"
            autoComplete="tel"
            placeholder="(555) 123-4567"
            value={form.phone}
            onChange={(e) => updateField("phone", e.target.value)}
            required
          />
        </div>
        <div className="form-group">
          <label htmlFor="profile-email">Email (optional)</label>
          <input
            id="profile-email"
            type="email"
            autoComplete="email"
            value={form.email}
            onChange={(e) => updateField("email", e.target.value)}
          />
        </div>
      </div>

      <div className="form-group">
        <label htmlFor="profile-language">Language</label>
        <select
          id="profile-language"
          value={form.language_id}
          onChange={(e) => updateField("language_id", e.target.value)}
        >
          <option value="">No preference</option>
          {languages.map((language) => (
            <option key={language.id} value={language.id}>
              {language.name}
            </option>
          ))}
        </select>
      </div>

      {error && <p className="error-message">{error}</p>}
      {message && <p className="success-message">{message}</p>}
      <button type="submit" className="btn btn-primary" disabled={saving}>
        {saving ? "Saving..." : "Save"}
      </button>
    </form>
  );
}

// Employees and admins: their details, read only.
function StaffDetails({ profile }) {
  return (
    <section className="account-section">
      <h3>Your details</h3>
      <dl className="account-facts">
        <div>
          <dt>Phone number</dt>
          <dd>{formatPhone(profile.phone)}</dd>
        </div>
        <div>
          <dt>Email</dt>
          <dd>{profile.email || "None"}</dd>
        </div>
        <div>
          <dt>Language</dt>
          <dd>{profile.language || "No preference"}</dd>
        </div>
      </dl>
      <p className="hint">Staff account details are managed by an admin.</p>
    </section>
  );
}

// Change your own password: the current one, then the new one twice.
function PasswordForm() {
  const { setUser, setLoginMessage } = useAuth();
  const [current, setCurrent] = useState("");
  const [password, setPassword] = useState("");
  const [confirm, setConfirm] = useState("");
  const [error, setError] = useState("");
  const [saving, setSaving] = useState(false);

  async function handleSubmit(e) {
    e.preventDefault();
    setError("");

    if (!current) return setError("Please enter your current password.");
    const problem = passwordProblem(password, confirm);
    if (problem) return setError(problem);

    setSaving(true);
    try {
      await api("/api/profile/password", {
        method: "POST",
        body: { current_password: current, new_password: password },
      });
      // The server logged this account out everywhere, this browser too.
      // Forgetting the user sends them to the login page, which brings them
      // back here once they log in with the new password. The login page
      // shows the message once.
      setLoginMessage("Your password was changed. Please log in with your new password.");
      setUser(null);
    } catch (err) {
      setError(err.message);
      setSaving(false);
    }
  }

  return (
    <form className="account-section" onSubmit={handleSubmit}>
      <h3>Change password</h3>
      <p className="hint">
        Afterwards you'll be logged out on every device, this one too, and log in
        again with the new password.
      </p>
      <div className="form-group">
        <label htmlFor="profile-current-password">Current password</label>
        <input
          id="profile-current-password"
          type="password"
          autoComplete="current-password"
          value={current}
          onChange={(e) => setCurrent(e.target.value)}
          required
        />
      </div>
      <NewPasswordFields
        idPrefix="profile"
        password={password}
        confirm={confirm}
        onPasswordChange={setPassword}
        onConfirmChange={setConfirm}
      />
      {error && <p className="error-message">{error}</p>}
      <button type="submit" className="btn btn-primary" disabled={saving}>
        {saving ? "Changing..." : "Change password"}
      </button>
    </form>
  );
}

export default Profile;
