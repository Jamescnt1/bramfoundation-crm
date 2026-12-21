export const kinds = ["Material", "Labor", "Freight", "Overhead", "Tax"] as const;
export type Line = {
  sku?: string;
  brand?: string;
  id: string;
  kind: typeof kinds[number];
  description: string;
  quantity: string;
  unit: string;
  sell: string;
  cost: string;
  basis: "unit" | "total";
  crew: string;
  phase: string;
  start: string;
  end: string;
};

export function blank(id: string): Line {
  return { id, kind: "Material", description: "", quantity: "1", unit: "EA",
    sell: "", cost: "", basis: "unit", crew: "", phase: "", start: "", end: "" };
}

export const sample: Line[] = [
  { ...blank("1"), description: "LVP plank", quantity: "1000", unit: "SF", sell: "4.50", cost: "2.75" },
  { ...blank("2"), kind: "Labor", description: "Install LVP", quantity: "1000", unit: "SF", sell: "2.50", cost: "1.50", crew: "Crew A", phase: "Main floor" },
  { ...blank("3"), kind: "Labor", description: "Floor preparation", sell: "600", cost: "350", basis: "total", crew: "Crew B", phase: "Prep" },
  { ...blank("4"), kind: "Freight", description: "Inbound freight", sell: "150", cost: "125" },
];

// Decimal strings only. Round half up once per extended line, in cents.
function scaled(input: string, precision: number) {
  const [whole, fraction = ""] = input.split(".");
  if (!/^\d{1,7}(\.\d+)?$/.test(input) || fraction.length > precision)
    throw Error("Use positive numbers or zero, up to 7 whole digits, 3 quantity decimals and 2 price decimals.");
  return BigInt(whole + fraction.padEnd(precision, "0"));
}

export function calculate(lines: Line[]) {
  let revenue = 0, direct = 0, overhead = 0, tax = 0;
  const rows = lines.map((line, index) => {
    try {
      if (!line.description.trim() || !line.unit.trim()) throw Error("Enter a description and unit.");
      const qty = scaled(line.quantity, 3);
      if (!qty) throw Error("Quantity must exceed zero.");
      const extend = (price: string) => Number((qty * scaled(price, 2) + BigInt(500)) / BigInt(1000));
      if (line.kind === "Labor" && (line.start || line.end) &&
          (!line.start || !line.end || line.end <= line.start))
        throw Error("Choose both dates with an end after the start.");
      const sell = line.kind === "Overhead" ? 0 : extend(line.sell);
      const cost = line.kind === "Tax" ? 0 : line.basis === "total" ? Number(scaled(line.cost, 2)) : extend(line.cost);
      if (line.kind === "Tax") tax += sell;
      else revenue += sell;
      if (line.kind === "Overhead") overhead += cost;
      else direct += cost;
      if (![revenue + tax, direct + overhead].every(Number.isSafeInteger)) throw Error("Amount exceeds supported range.");
      return { sell, cost };
    } catch (error) {
      throw Error("Line " + (index + 1) + " — " + (error as Error).message);
    }
  });
  const gross = revenue - direct;
  return { rows, revenue, direct, gross, overhead, tax, total: revenue + tax,
    netEstimate: gross - overhead, margin: revenue ? 100 * gross / revenue : null };
}
