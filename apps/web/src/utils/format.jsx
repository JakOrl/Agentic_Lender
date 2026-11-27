export const NOT_VALUED = "Not valued yet";

export const eur = (n) =>
  Number.isFinite(n) ? `€${n.toLocaleString("en-IE")}` : NOT_VALUED;

export const pct = (ratio) =>
  Number.isFinite(ratio) ? `${(ratio * 100).toFixed(1)}%` : NOT_VALUED;

export const yesNo = (b) =>
  typeof b === "boolean" ? (b ? "yes" : "no") : NOT_VALUED;

export const label = (s) =>
  typeof s === "string" && s ? s.replace(/_/g, " ") : NOT_VALUED;

export const apr = (v) =>
  Number.isFinite(v) ? `${v.toFixed(2)}%` : NOT_VALUED;

export const discountApr = (basisPoints) =>
  `${((basisPoints ?? 0) / 100).toFixed(2)}%`;

export const date = (v) =>
  v
    ? new Date(v).toLocaleString([], {
        dateStyle: "short",
        timeStyle: "short",
      })
    : NOT_VALUED;

export const textList = (v) =>
  Array.isArray(v)
    ? v.map((x) => (typeof x === "string" ? x : x?.description ?? x?.message ?? JSON.stringify(x)))
    : [];