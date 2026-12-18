// The author's badge on an Expert Advice post, shown in the post's top right
// corner (.post-top in index.css). The server works out which one from the
// author's account (author_badge):
//   "expert" - a business or city account the store verified
//   "staff"  - an employee or admin
//   null     - no badge
function AuthorBadge({ badge }) {
  if (badge === "expert") {
    return (
      <span className="author-badge author-badge-expert" title="A business or city account verified by the store">
        ✓ Verified expert
      </span>
    );
  }
  if (badge === "staff") {
    return <span className="author-badge author-badge-staff">Store staff</span>;
  }
  return null;
}

export default AuthorBadge;
