import { useApiData } from "../hooks/useApiData";

// A language menu: "No preference", then every language an account can choose
// (GET /api/languages), in the order admins set. Used by Profile and the admin
// account forms.
//
//   <LanguageSelect id="profile-language" value={form.language_id}
//     onChange={(value) => ...} current={{ id: 3, name: "Tagalog" }} />
//
// value is the chosen language's id as a string ("" for No preference).
//
// current is the account's saved language, { id, name }, or null. If an admin
// has hidden that language since, it isn't in the list, so it's added at the
// end as "Tagalog (no longer offered)": the account can keep it when saving
// (the server allows that), but nobody can newly choose it.
//
// The menu is only drawn once the list has loaded. A <select> that gets its
// options after it first appears keeps showing its first option instead of
// the chosen one, so before then a disabled "Loading..." menu stands in.
function LanguageSelect({ id, value, onChange, current = null }) {
  const { data, error } = useApiData("/api/languages");

  if (!data) {
    return (
      <select id={id} disabled>
        <option>{error ? "Couldn't load languages" : "Loading..."}</option>
      </select>
    );
  }

  const languages = data.languages;
  const currentIsHidden =
    current && current.id && !languages.some((language) => language.id === current.id);

  return (
    <select id={id} value={value} onChange={(e) => onChange(e.target.value)}>
      <option value="">No preference</option>
      {languages.map((language) => (
        <option key={language.id} value={language.id}>
          {language.name}
        </option>
      ))}
      {currentIsHidden && (
        <option value={current.id}>{current.name} (no longer offered)</option>
      )}
    </select>
  );
}

export default LanguageSelect;
