import { pincodePattern } from "./shipping";

export const checkoutFields = [
  { name: "fullName", label: "Full name", autoComplete: "name", maxLength: 120 },
  { name: "email", label: "Email", autoComplete: "email", type: "email", maxLength: 254 },
  { name: "phone", label: "Phone number", autoComplete: "tel", type: "tel", maxLength: 18 },
  { name: "line1", label: "Address line 1", autoComplete: "address-line1", maxLength: 160 },
  { name: "line2", label: "Address line 2 (optional)", autoComplete: "address-line2", maxLength: 160 },
  { name: "city", label: "City", autoComplete: "address-level2", maxLength: 80 },
  { name: "state", label: "State", autoComplete: "address-level1", maxLength: 80 },
  { name: "pincode", label: "Pincode", autoComplete: "postal-code", maxLength: 6 },
] as const;

type CheckoutField = (typeof checkoutFields)[number]["name"];

export function checkoutErrors(values: FormData) {
  const errors: Partial<Record<CheckoutField, string>> = {};
  for (const { name, label, maxLength } of checkoutFields) {
    const input = values.get(name);
    const value = typeof input === "string" ? input.trim() : "";
    if ((!value && name !== "line2") || value.length > maxLength) errors[name] = `Enter a valid ${label.toLowerCase()}.`;
    else if (name === "email" && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value)) errors[name] = "Enter a valid email address.";
    else if (name === "phone" && !/^(?:\+91)?[6-9]\d{9}$/.test(value.replace(/[\s-]/g, ""))) errors[name] = "Enter a 10-digit Indian mobile number, with optional +91.";
    else if (name === "pincode" && !pincodePattern.test(value)) errors[name] = "Enter a valid six-digit Indian pincode.";
  }
  return errors;
}
