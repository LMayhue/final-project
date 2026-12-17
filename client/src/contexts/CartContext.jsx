import { createContext, useState, useEffect } from "react";
import { useAuth } from "../hooks/useAuth";
import { api } from "../utils/api";

export const CartContext = createContext();

// Holds how many lines are in the logged-in user's cart, for the number on
// the navbar's cart icon. It's loaded when someone logs in, and pages that
// change the cart (the item page, the Cart page) update it from the cart the
// server sends back, so the number stays right without reloading.
//
//   const { cartCount, setCartCount } = useCart();
//
// cartCount is null for a guest and until the cart has loaded.
export function CartProvider({ children }) {
  const { user } = useAuth();
  const [cartCount, setCartCount] = useState(null);

  // Load the count whenever a different user logs in (or logs out).
  const userId = user ? user.id : null;
  useEffect(() => {
    setCartCount(null);
    if (!userId) return;

    let ignore = false;
    api("/api/cart")
      .then((data) => {
        if (!ignore) setCartCount(data.items.length);
      })
      .catch(() => {}); // the icon just shows no number
    return () => {
      ignore = true;
    };
  }, [userId]);

  return (
    <CartContext.Provider value={{ cartCount, setCartCount }}>
      {children}
    </CartContext.Provider>
  );
}
