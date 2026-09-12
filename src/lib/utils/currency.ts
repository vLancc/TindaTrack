export function formatPeso(amount: number): string {
  return `₱${amount.toLocaleString("en-PH", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })}`;
}

export function roundToCentavo(amount: number): number {
  return Math.round(amount * 100) / 100;
}
