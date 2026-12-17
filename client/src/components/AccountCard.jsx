import { Link } from "react-router";
import { roleLabel } from "../utils/accounts";
import { formatPhone } from "../utils/phone";

// One account in the admin list, as a card linking to its page
// (/admin/accounts/:id): username, role (and account type), a Deactivated
// badge if it can't log in, phone, email and order count.
function AccountCard({ account }) {
  const orders = account.order_count === 1 ? "1 order" : `${account.order_count} orders`;

  return (
    <Link to={`/admin/accounts/${account.id}`} className="account-card">
      <span className="account-card-top">
        <strong>{account.username}</strong>
        <span className="badges">
          {!account.active && (
            <span className="status-badge badge-deactivated">Deactivated</span>
          )}
          {/* role-badge-admin, role-badge-employee, ... pick the color. */}
          <span className={`status-badge role-badge-${account.role}`}>
            {roleLabel(account)}
          </span>
        </span>
      </span>
      <span>
        {formatPhone(account.phone)}
        {account.email && ` · ${account.email}`}
      </span>
      <span className="hint">{orders}</span>
    </Link>
  );
}

export default AccountCard;
