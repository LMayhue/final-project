import { Link, useParams } from "react-router";
import { useApiData } from "../hooks/useApiData";

// /catalog/:categoryId: the items in one category. Items an admin has hidden,
// and items with no sizes left to order, aren't included by the server.
function CategoryItems() {
  const { categoryId } = useParams();
  const { data, error, loading } = useApiData(`/api/categories/${categoryId}/items`);

  if (loading) return <p>Loading...</p>;
  if (error) {
    return (
      <div>
        <p className="error-message">{error}</p>
        <Link to="/catalog">Back to the catalog</Link>
      </div>
    );
  }

  const { category, items } = data;

  return (
    <div>
      <p className="breadcrumbs">
        <Link to="/catalog">Catalog</Link> › {category.name}
      </p>
      <h2>{category.name}</h2>
      {items.length === 0 ? (
        <p>Nothing in this category can be ordered right now.</p>
      ) : (
        <ul className="link-list">
          {items.map((item) => (
            <li key={item.id}>
              <Link to={`/items/${item.id}`}>{item.name}</Link>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

export default CategoryItems;
