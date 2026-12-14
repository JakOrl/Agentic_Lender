//==================================================================
// Table (card and row)
// Two small building blocks for the two-column tables used on the dossier and
// audit pages: a Card that wraps a table with a heading, and a Row that shows a
// label beside its value.
//==================================================================

//==================================================================
// A bordered card holding a table. Takes a heading for the top and the
// Row elements as children.
//==================================================================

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

//==================================================================
// One table row with a label on the left and its value on the right. Takes
// the label (k) and the value as children.
//==================================================================

export function Row({ k, children }) {
    return (
        <tr className="dossierRow">
        <td>{k}</td>
        <td>{children}</td>
        </tr>
    );
}