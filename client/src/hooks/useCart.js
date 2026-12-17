import { useContext } from "react";
import { CartContext } from "../contexts/CartContext";

// { cartCount, setCartCount } from CartContext.
export function useCart() {
  return useContext(CartContext);
}
