import { expect, test } from "vitest";
import { screen } from "../src/lib/policy.ts";

const result = (...t: string[]) => screen(...t).result;

test.each([
  "9mm pistol with holster", "AK-47", "Hunting rifle", "Gun for sale", "bandook", "بندوق", "Sex toys, discreet packing", "Vibrator", "Charas best quality", "Vodka 1L", "Fake passport",
])("blocks %s", (text) => expect(result(text)).toBe("blocked"));

test.each(["p1stol", "P.I.S.T.O.L", "pi$tol", "s e x  t o y", "vibrat0r", "piiiiistol", "PÍSTOL", "p1stols", "Pistols and rifles", "vibrators"])("sees through %s", (text) => expect(result(text)).toBe("blocked"));

test.each([
  "Hot glue gun with 20 sticks", "Glue guns, pack of 2", "Water guns", "Massage gun, 4 heads", "Heat gun 2000 W", "Top Gun poster", "Water gun for kids", "Bath bombs, set of 6", "Wine glasses, set of 4",
  "Cordless drill", "Begun again, a novel", "Shotgunner band T-shirt", "Sussex toy museum mug", "Bulletproof coffee mug", "Gunmetal grey desk lamp", "Leather boots size 42", "Skillet",
])("allows %s", (text) => expect(result(text)).toBe("ok"));

test("a safe phrase doesn't hide a banned one next to it", () => {
  expect(result("Glue gun and a real gun")).toBe("blocked");
});

test("checks every field, not only the title", () => {
  expect(result("Nice gift", "Comes with ammunition")).toBe("blocked");
});

test("holds unclear items for an admin", () => {
  expect(screen("Decorative sword")).toEqual({ result: "review", rule: "weapons", word: "sword" });
  expect(result("Replica watch")).toBe("review");
});
