import { useRequireUser } from "../hooks/useRequireUser";

// Wraps the admin pages: <AdminOnly><AccountList /></AdminOnly>.
// Guests are sent to the login page (by useRequireUser), and logged-in users
// who aren't admins get a message instead of the page (`message`, if given).
// The page inside only renders, and loads its data, for an admin.
// This only hides the page: the server answers 403 to any /api/admin request
// from someone who isn't an admin.
function AdminOnly({ children, message = "Only admins can manage accounts." }) {
  const user = useRequireUser();

  if (!user) return null; // being sent to the login page
  if (user.role !== "admin") {
    return <p className="error-message">{message}</p>;
  }
  return children;
}

export default AdminOnly;
