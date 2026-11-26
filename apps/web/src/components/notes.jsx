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