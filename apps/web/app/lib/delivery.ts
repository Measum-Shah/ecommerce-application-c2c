import type { Seller } from "./catalog";

export const cities = ["Karachi", "Lahore", "Islamabad", "Multan", "Faisalabad", "Peshawar", "Quetta", "Vehari"];

const province: Record<string, string> = {
  Hala: "Sindh", Karachi: "Sindh", Lahore: "Punjab", Multan: "Punjab", Kasur: "Punjab", Sialkot: "Punjab", Faisalabad: "Punjab",
  Vehari: "Punjab", Islamabad: "Capital", Peshawar: "KP", Quetta: "Balochistan",
};

/** Rough estimate by distance. Courier data replaces this later. */
export function deliveryDays(seller: Seller, city: string) {
  if (seller.city === city) return "1 to 2 days";
  return province[seller.city] === province[city] ? "2 to 3 days" : "3 to 5 days";
}
