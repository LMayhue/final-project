import { Link } from "react-router";
import { useApiData } from "../hooks/useApiData";

// /catalog: every category. Public, like the rest of the catalog.
function Catalog() {
  const { data, error, loading } = useApiData("/api/categories");

  if (loading) return <p>Loading the catalog...</p>;
  if (error) return <p className="error-message">{error}</p>;

  const { categories } = data;

  return (
    <div>
      <h2>Catalog</h2>
      {categories.length === 0 ? (
        <p>The catalog is empty right now.</p>
      ) : (
        <ul className="link-list">
          {categories.map((category) => (
            <li key={category.id}>
              <Link to={`/catalog/${category.id}`}>{category.name}</Link>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

export default Catalog;
