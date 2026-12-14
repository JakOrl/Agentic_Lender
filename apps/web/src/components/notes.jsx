//==================================================================
// Notes (bulleted list)
// A tiny component that shows a list of short text notes as bullet points.
// Used for things like an agent's concerns and risk flags.
//==================================================================

export default function Notes({ items }) {
    if (!items?.length) return null;
    return (
        <ul className="description list-disc pl-5">
        {items.map((t, i) => (
            <li key={i}>{t}</li>
        ))}
        </ul>
    );
}