//==================================================================
// PriceRange (valuation range bar)
// A small bar chart that shows where the asking price sits compared with the
// valuation model's estimate and its low to high range. The shaded band is the
// model's range, the solid line is its estimate and the dashed line is the
// asking price. It also carries a plain-text description for screen readers.
//==================================================================

import { eur } from "../utils/format";

export default function PriceRange({ asking, estimate, range }) {
    if (!Number.isFinite(asking) || !Number.isFinite(estimate) || !Array.isArray(range)) return null;
    const [lo, hi] = range;
    if (!Number.isFinite(lo) || !Number.isFinite(hi)) return null;

    const min = Math.min(lo, asking) * 0.97;
    const max = Math.max(hi, asking) * 1.03;

    const pos = (v) => `${((v - min) / (max - min)) * 100}%`;

    return (
        <div className="my-3" role="img"
        aria-label={`Model range ${eur(lo)} to ${eur(hi)}, model estimate ${eur(estimate)}, asking price ${eur(asking)}`}>
        <div className="relative h-6" style={{ background: "rgba(128,128,128,0.15)" }}>
            <div className="absolute top-0 h-full"
            style={{ left: pos(lo), width: `${((hi - lo) / (max - min)) * 100}%`, background: "rgba(100,150,255,0.35)" }} />
            <div className="absolute top-0 h-full"
            style={{ left: pos(estimate), borderLeft: "max(1px, 0.12rem) solid currentColor" }} />
            <div className="absolute top-0 h-full"
            style={{ left: pos(asking), borderLeft: "max(1px, 0.12rem) dashed currentColor" }} />
        </div>
        <div className="flex justify-between font-mono text-sm pt-1">
            <span>{eur(min)}</span>
            <span>solid = model estimate, dashed = asking, band = model range</span>
            <span>{eur(max)}</span>
        </div>
        </div>
    );
}