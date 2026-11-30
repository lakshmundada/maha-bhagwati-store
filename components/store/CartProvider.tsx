"use client";

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
} from "react";
import { checkCart } from "@/app/(store)/checkout/actions";
import type { CartItem } from "@/types/database";

const CART_STORAGE_KEY = "maha_bhagwati_cart";

export function cartSelection(items: readonly Pick<CartItem, "variantId" | "quantity" | "price">[]) {
  return JSON.stringify(items.map(({ variantId, quantity, price }) => [variantId, quantity, price]).sort());
}

export function savedCartSelection() {
  return cartSelection(parseCartItems(localStorage.getItem(CART_STORAGE_KEY) ?? "[]"));
}

interface CartContextValue {
  items: CartItem[];
  isHydrated: boolean;
  addItem: (item: CartItem) => Promise<boolean>;
  removeItem: (variantId: string) => void;
  updateQuantity: (variantId: string, quantity: number) => void;
  clearCartIfMatching: (selection: string) => void;
  totalItems: number;
  subtotal: number;
  isOpen: boolean;
  inventoryMessage: string;
  openCart: () => void;
  closeCart: () => void;
}

const CartContext = createContext<CartContextValue | null>(null);

export function CartProvider({ children }: { children: React.ReactNode }) {
  const [items, setItems] = useState<CartItem[]>([]);
  const [isHydrated, setIsHydrated] = useState(false);
  const [isOpen, setIsOpen] = useState(false);
  const [inventoryMessage, setInventoryMessage] = useState("");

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

  useEffect(() => {
    function syncCart(event: StorageEvent) {
      if (event.key !== CART_STORAGE_KEY || event.storageArea !== localStorage) return;
      try {
        setItems(parseCartItems(localStorage.getItem(CART_STORAGE_KEY) ?? "[]"));
      } catch {
        setInventoryMessage("The saved cart could not be loaded. Reload before checkout.");
      }
    }
    window.addEventListener("storage", syncCart);
    return () => window.removeEventListener("storage", syncCart);
  }, []);

  const cartVariants = JSON.stringify(items.map(({ variantId }) => variantId));
  useEffect(() => {
    const variantIds: string[] = JSON.parse(cartVariants);
    if (!isHydrated || !variantIds.length) return;
    let active = true;
    void checkCart(variantIds.map((variantId) => ({ variantId, quantity: 1 }))).then((result) => {
      if (!active) return;
      if (result.status !== "checked") {
        setInventoryMessage("Current stock could not be checked. Try again before increasing quantities.");
        return;
      }
      const stock = new Map(result.items.map((item) => [item.variantId, item.stock]));
      setItems((current) => current.map((item) =>
        stock.has(item.variantId) ? { ...item, maxStock: stock.get(item.variantId)! } : item));
      setInventoryMessage("");
    }).catch(() => {
      if (active) setInventoryMessage("Current stock could not be checked.");
    });
    return () => { active = false; };
  }, [cartVariants, isHydrated, isOpen]);

  const addItem = useCallback(async (item: CartItem) => {
    if (!Number.isSafeInteger(item.quantity) || item.quantity < 1 || item.quantity > 9999) return false;
    try {
      const result = await checkCart([{ variantId: item.variantId, quantity: item.quantity }]);
      if (result.status !== "checked" || !result.items[0]?.available || result.items[0].price !== item.price) return false;
      const maxStock = Math.min(result.items[0].stock, 9999);
      const existing = items.find((line) => line.variantId === item.variantId)?.quantity ?? 0;
      if (existing + item.quantity > maxStock || (!existing && items.length >= 100)) return false;
      setItems((currentItems) => {
        const current = currentItems.find((line) => line.variantId === item.variantId);
        const quantity = (current?.quantity ?? 0) + item.quantity;
        if (quantity > maxStock || (!current && currentItems.length >= 100)) return currentItems;
        const updated = { ...item, maxStock, quantity };
        return current ? currentItems.map((line) => line.variantId === item.variantId ? updated : line) : [...currentItems, updated];
      });
      return true;
    } catch {
      return false;
    }
  }, [items]);

  const removeItem = useCallback((variantId: string) => {
    setItems((currentItems) =>
      currentItems.filter((item) => item.variantId !== variantId),
    );
  }, []);

  const updateQuantity = useCallback(async (variantId: string, quantity: number) => {
    if (!Number.isSafeInteger(quantity) || quantity < 0) return;
    const item = items.find((line) => line.variantId === variantId);
    if (!item) return;
    if (quantity === 0) { removeItem(variantId); return; }
    let maxStock = item.maxStock;
    if (quantity > item.quantity) {
      if (quantity > 9999) return;
      try {
        const result = await checkCart([{ variantId, quantity }]);
        if (result.status !== "checked") throw new Error("Stock unavailable");
        maxStock = Math.min(result.items[0]?.stock ?? 0, 9999);
        if (!result.items[0]?.available) {
          setItems((current) => current.map((line) => line.variantId === variantId ? { ...line, maxStock } : line));
          setInventoryMessage(`Only ${maxStock} available for ${item.name}. Reduce the quantity or remove it.`);
          return;
        }
        setInventoryMessage("");
      } catch {
        setInventoryMessage("Current stock could not be checked. Try again before increasing quantities.");
        return;
      }
    }
    setItems((current) => current.map((line) =>
      line.variantId === variantId && line.quantity === item.quantity ? { ...line, quantity, maxStock } : line));
  }, [items, removeItem]);

  const clearCartIfMatching = useCallback((selection: string) => {
    if (savedCartSelection() !== selection) return;
    localStorage.setItem(CART_STORAGE_KEY, "[]");
    setItems((current) => cartSelection(current) === selection ? [] : current);
  }, []);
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
      clearCartIfMatching,
      totalItems,
      subtotal,
      isOpen,
      inventoryMessage,
      openCart,
      closeCart,
    }),
    [
      addItem,
      clearCartIfMatching,
      closeCart,
      isHydrated,
      isOpen,
      inventoryMessage,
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
    const variantId = item.variantId.toLowerCase();
    const existingItem = itemsByVariant.get(variantId);
    itemsByVariant.set(variantId, {
      ...item,
      variantId,
      quantity: (existingItem?.quantity ?? 0) + item.quantity,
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
    /^[a-f\d]{8}(?:-[a-f\d]{4}){3}-[a-f\d]{12}$/i.test(item.variantId) &&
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
    Number.isSafeInteger(item.quantity) &&
    item.quantity > 0 &&
    typeof item.maxStock === "number" &&
    Number.isSafeInteger(item.maxStock) &&
    item.maxStock >= 0
  );
}
