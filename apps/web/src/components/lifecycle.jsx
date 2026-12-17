//==================================================================
// Lifecycle (application progress tracker)
// Shows how far a loan application has got through its lifecycle as a row of
// steps: Applied, AI Deliberated, Underwriter Approved, Funded and Closed.
// The current step is highlighted. A declined application shows a shorter
// path that ends at Declined.
//==================================================================

const LIFECYCLE = ["Applied", "AI_Deliberated", "Underwriter_Approved", "Funded", "Closed"];

export default function Lifecycle({ status }) {
    const declined = status === "Declined";
    const steps = declined
        ? ["Applied", "AI_Deliberated", "Declined"]
        : LIFECYCLE;
    const current = steps.indexOf(status);

    return (
        <div className="white-card-shadow light:black-card-shadow">
            <h2 className="px-3 pt-2">Progress Status</h2>
            <ol className="lifecycle-list-div" aria-label="Application lifecycle">
                {steps.map((s, i) => (
                    <li
                    key={s}
                    aria-current={i === current ? "step" : undefined}
                    className={i === current ? "font-bold opacity-arrow" : i < current ? "" : "opacity-50 hover:opacity-100"}
                    >
                    <div className="flex items-center gap-3 lifecycle-item-div">
                        <p className="border p-4">{s}</p>
                        <p className="pr-3 lifecycle-item-arrow">{i < steps.length - 1 && ">>"}</p>
                    </div>
                    </li>
                ))}
            </ol>
        </div>
        
    );
}