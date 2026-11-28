"use client";

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
} from "react";
import type { CartItem } from "@/types/database";

const CART_STORAGE_KEY = "maha_bhagwati_cart";

interface CartContextValue {
  items: CartItem[];
  isHydrated: boolean;
  addItem: (item: CartItem) => void;
  removeItem: (variantId: string) => void;
  updateQuantity: (variantId: string, quantity: number) => void;
  clearCart: () => void;
  totalItems: number;
  subtotal: number;
  isOpen: boolean;
  openCart: () => void;
  closeCart: () => void;
}

const CartContext = createContext<CartContextValue | null>(null);

export function CartProvider({ children }: { children: React.ReactNode }) {
  const [items, setItems] = useState<CartItem[]>([]);
  const [isHydrated, setIsHydrated] = useState(false);
  const [isOpen, setIsOpen] = useState(false);

  useEffect(() => {
    let active = true;

    Promise.resolve().then(() => {
      if (!active) {
        return;
      }

      try {
        const savedCart = window.localStorage.getItem(CART_STORAGE_KEY);
        setItems(savedCart ? parseCartItems(savedCart) : []);
      } catch (error) {
        console.error(
          "Failed to restore the shopping cart from localStorage:",
          error,
        );
      } finally {
        setIsHydrated(true);
      }
    });

    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    if (!isHydrated) {
      return;
    }

    try {
      window.localStorage.setItem(CART_STORAGE_KEY, JSON.stringify(items));
    } catch (error) {
      console.error("Failed to save the shopping cart to localStorage:", error);
    }
  }, [isHydrated, items]);

  const addItem = useCallback((item: CartItem) => {
    const maxStock = Math.floor(item.maxStock);
    if (!Number.isFinite(item.maxStock) || maxStock < 1) {
      return;
    }

    const requestedQuantity = Number.isFinite(item.quantity)
      ? Math.floor(item.quantity)
      : 1;
    const quantity = Math.max(1, Math.min(requestedQuantity, maxStock));
    const newItem = { ...item, maxStock, quantity };

    setItems((currentItems) => {
      const existingItem = currentItems.find(
        (currentItem) => currentItem.variantId === item.variantId,
      );

      if (!existingItem) {
        return [...currentItems, newItem];
      }

      const updatedQuantity = Math.min(
        existingItem.quantity + quantity,
        maxStock,
      );
      return currentItems.map((currentItem) =>
        currentItem.variantId === item.variantId
          ? { ...newItem, quantity: updatedQuantity }
          : currentItem,
      );
    });
  }, []);

  const removeItem = useCallback((variantId: string) => {
    setItems((currentItems) =>
      currentItems.filter((item) => item.variantId !== variantId),
    );
  }, []);

  const updateQuantity = useCallback(
    (variantId: string, quantity: number) => {
      if (!Number.isFinite(quantity)) {
        console.error("Cart quantity must be a finite number.");
        return;
      }

      setItems((currentItems) =>
        currentItems.flatMap((item) => {
          if (item.variantId !== variantId) {
            return [item];
          }

          if (quantity < 1 || item.maxStock < 1) {
            return [];
          }

          const boundedQuantity = Math.min(
            Math.floor(quantity),
            Math.floor(item.maxStock),
          );
          return boundedQuantity > 0
            ? [{ ...item, quantity: boundedQuantity }]
            : [];
        }),
      );
    },
    [],
  );

  const clearCart = useCallback(() => setItems([]), []);
  const openCart = useCallback(() => setIsOpen(true), []);
  const closeCart = useCallback(() => setIsOpen(false), []);

  const totalItems = useMemo(
    () => items.reduce((total, item) => total + item.quantity, 0),
    [items],
  );
  const subtotal = useMemo(
    () => items.reduce((total, item) => total + item.price * item.quantity, 0),
    [items],
  );

  const value = useMemo(
    () => ({
      items,
      isHydrated,
      addItem,
      removeItem,
      updateQuantity,
      clearCart,
      totalItems,
      subtotal,
      isOpen,
      openCart,
      closeCart,
    }),
    [
      addItem,
      clearCart,
      closeCart,
      isHydrated,
      isOpen,
      items,
      openCart,
      removeItem,
      subtotal,
      totalItems,
      updateQuantity,
    ],
  );

  return <CartContext.Provider value={value}>{children}</CartContext.Provider>;
}

export function useCart() {
  const cart = useContext(CartContext);
  if (!cart) {
    throw new Error("useCart must be used within a CartProvider.");
  }
  return cart;
}

function parseCartItems(serializedCart: string): CartItem[] {
  const parsed: unknown = JSON.parse(serializedCart);
  if (!Array.isArray(parsed)) {
    throw new Error("Stored cart data must be an array.");
  }

  const validItems = parsed.filter(isCartItem);
  if (validItems.length !== parsed.length) {
    console.error("Invalid items were discarded while restoring the cart.");
  }

  const itemsByVariant = new Map<string, CartItem>();
  for (const item of validItems) {
    const maxStock = Math.floor(item.maxStock);
    if (maxStock < 1 || item.quantity < 1) {
      continue;
    }

    const quantity = Math.min(Math.floor(item.quantity), maxStock);
    const existingItem = itemsByVariant.get(item.variantId);
    itemsByVariant.set(item.variantId, {
      ...item,
      maxStock,
      quantity: Math.min((existingItem?.quantity ?? 0) + quantity, maxStock),
    });
  }

  return [...itemsByVariant.values()];
}

function isCartItem(value: unknown): value is CartItem {
  if (typeof value !== "object" || value === null || Array.isArray(value)) {
    return false;
  }

  const item = value as Record<string, unknown>;
  return (
    typeof item.productId === "string" &&
    typeof item.variantId === "string" &&
    typeof item.name === "string" &&
    typeof item.slug === "string" &&
    typeof item.weightLabel === "string" &&
    typeof item.price === "number" &&
    Number.isFinite(item.price) &&
    item.price >= 0 &&
    typeof item.mrp === "number" &&
    Number.isFinite(item.mrp) &&
    item.mrp >= 0 &&
    (typeof item.imageUrl === "string" || item.imageUrl === null) &&
    typeof item.quantity === "number" &&
    Number.isFinite(item.quantity) &&
    typeof item.maxStock === "number" &&
    Number.isFinite(item.maxStock) &&
    item.maxStock >= 0
  );
}
