import { Routes, Route } from "react-router";
import { useAuth } from "./hooks/useAuth";
import Navbar from "./components/Navbar";
import Home from "./pages/Home";
import Login from "./pages/Login";
import Register from "./pages/Register";
import Catalog from "./pages/Catalog";
import CategoryItems from "./pages/CategoryItems";
import ItemDetail from "./pages/ItemDetail";
import Cart from "./pages/Cart";
import OrderDetail from "./pages/OrderDetail";
import MyOrders from "./pages/MyOrders";
import Contact from "./pages/Contact";
import OrderQueue from "./pages/OrderQueue";
import Profile from "./pages/Profile";
import AdviceBoard from "./pages/AdviceBoard";
import AdviceQuestion from "./pages/AdviceQuestion";
import AdviceAsk from "./pages/AdviceAsk";
import AdminReports from "./pages/AdminReports";
import AdminLanguages from "./pages/AdminLanguages";
import AdminCatalog from "./pages/AdminCatalog";
import AdminCatalogCategory from "./pages/AdminCatalogCategory";
import AdminCatalogItem from "./pages/AdminCatalogItem";
import Notifications from "./pages/Notifications";
import AdminAccounts from "./pages/AdminAccounts";
import AdminAccountNew from "./pages/AdminAccountNew";
import AdminAccountDetail from "./pages/AdminAccountDetail";
import NotFound from "./pages/NotFound";

function App() {
  const { loading } = useAuth();

  if (loading) {
    return <p>Loading...</p>;
  }

  return (
    <>
      <Navbar />
      <main className="container">
        <Routes>
          <Route path="/" element={<Home />} />
          <Route path="/login" element={<Login />} />
          <Route path="/register" element={<Register />} />
          <Route path="/catalog" element={<Catalog />} />
          <Route path="/catalog/:categoryId" element={<CategoryItems />} />
          <Route path="/items/:itemId" element={<ItemDetail />} />
          <Route path="/cart" element={<Cart />} />
          <Route path="/orders" element={<MyOrders />} />
          <Route path="/orders/:orderId" element={<OrderDetail />} />
          <Route path="/contact" element={<Contact />} />
          <Route path="/profile" element={<Profile />} />
          <Route path="/notifications" element={<Notifications />} />
          {/* Expert Advice board (public; asking needs a login). "new" is
              matched before :questionId, as with the accounts pages. */}
          <Route path="/discussion" element={<AdviceBoard />} />
          <Route path="/discussion/new" element={<AdviceAsk />} />
          <Route path="/discussion/:questionId" element={<AdviceQuestion />} />
          {/* Staff (employees and admins). */}
          <Route path="/queue" element={<OrderQueue />} />
          {/* Admin account management. "new" is matched before :userId,
              because React Router prefers a fixed path over a parameter. */}
          <Route path="/admin/accounts" element={<AdminAccounts />} />
          <Route path="/admin/accounts/new" element={<AdminAccountNew />} />
          <Route path="/admin/accounts/:userId" element={<AdminAccountDetail />} />
          {/* Admins manage the language list. */}
          <Route path="/admin/languages" element={<AdminLanguages />} />
          {/* The admin catalog editor: categories, then one category's items,
              then one item with its sizes and lengths. */}
          <Route path="/admin/catalog" element={<AdminCatalog />} />
          <Route path="/admin/catalog/:categoryId" element={<AdminCatalogCategory />} />
          <Route path="/admin/catalog/items/:itemId" element={<AdminCatalogItem />} />
          {/* Admins review reported Expert Advice posts. */}
          <Route path="/admin/reports" element={<AdminReports />} />
          {/* Any other URL. */}
          <Route path="*" element={<NotFound />} />
        </Routes>
      </main>
    </>
  );
}

export default App;
