import { createRoot } from "react-dom/client";
import { BrowserRouter } from "react-router";
import { AuthProvider } from "./contexts/AuthContext.jsx";
import { CartProvider } from "./contexts/CartContext.jsx";
import { NotificationProvider } from "./contexts/NotificationContext.jsx";
import App from "./App.jsx";
import "./index.css";

// CartProvider and NotificationProvider go inside AuthProvider: they need to
// know who's logged in. NotificationProvider also watches page changes, so it
// goes inside BrowserRouter.
createRoot(document.getElementById("root")).render(
  <BrowserRouter>
    <AuthProvider>
      <CartProvider>
        <NotificationProvider>
          <App />
        </NotificationProvider>
      </CartProvider>
    </AuthProvider>
  </BrowserRouter>
);
