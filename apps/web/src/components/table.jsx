export function Card({ heading, children }) {
    return (
        <div className="white-card-shadow light:black-card-shadow p-3">
        <table>
            <thead>
            <tr className="audit-th">
                <th colSpan={2}>{heading}</th>
            </tr>
            </thead>
            <tbody>
            <tr>
                <td colSpan={2} className="invisibleRow no-highlight"></td>
            </tr>
            {children}
            </tbody>
        </table>
        </div>
    );
}

export function Row({ k, children }) {
    return (
        <tr className="dossierRow">
        <td>{k}</td>
        <td>{children}</td>
        </tr>
    );
}