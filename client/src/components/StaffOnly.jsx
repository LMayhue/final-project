import { useRequireUser } from "../hooks/useRequireUser";

// Wraps the staff pages (employees and admins): <StaffOnly><Queue /></StaffOnly>.
// Guests are sent to the login page (by useRequireUser), and customers get a
// message instead of the page. The page inside only renders, and loads its
// data, for staff.
// This only hides the page: the server answers 403 to any /api/staff request
// from a customer.
function StaffOnly({ children }) {
  const user = useRequireUser();

  if (!user) return null; // being sent to the login page
  if (user.role !== "employee" && user.role !== "admin") {
    return <p className="error-message">Only store staff can see the order queue.</p>;
  }
  return children;
}

export default StaffOnly;
