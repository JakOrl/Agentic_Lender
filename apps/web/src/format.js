export const NOT_VALUED = "Not valued yet";

export const eur = (n) =>
  Number.isFinite(n) ? `€${n.toLocaleString("en-IE")}` : NOT_VALUED;

export const pct = (ratio) =>
  Number.isFinite(ratio) ? `${(ratio * 100).toFixed(1)}%` : NOT_VALUED;

export const yesNo = (b) =>
  typeof b === "boolean" ? (b ? "yes" : "no") : NOT_VALUED;

export const label = (s) =>
  typeof s === "string" && s ? s.replace(/_/g, " ") : NOT_VALUED;