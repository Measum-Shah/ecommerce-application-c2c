/** All money is stored in whole paisa, so totals never pick up rounding errors. */
export const rupees = (amount: number) => Math.round(amount * 100);

export function formatPrice(paisa: number) {
  const sign = paisa < 0 ? "-" : "";
  const abs = Math.abs(paisa);
  const whole = Math.floor(abs / 100).toLocaleString("en-US");
  const rest = abs % 100;
  return `${sign}Rs ${whole}${rest ? `.${String(rest).padStart(2, "0")}` : ""}`;
}
