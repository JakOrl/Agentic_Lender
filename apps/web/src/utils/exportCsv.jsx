//==================================================================
// Export CSV
// Pure helpers that turn the Export Summary's sections into CSV text and
// trigger a browser download of it. The CSV has the columns Section, Field,
// Value, so it opens in Excel or Sheets as the same case file that the
// printable page shows.
//==================================================================

import { NOT_VALUED } from "./format";

const cell = (v) => `"${String(v ?? "").replace(/"/g, '""')}"`;

//==================================================================
// Builds the CSV text from a list of sections. Each section is an object
// with a title and a list of [name, value] rows; empty rows (spacers) are
// skipped and empty values become the not-valued text. Starts with a byte
// order mark so Excel reads the euro sign correctly.
//==================================================================

export function toCsv(sections) {
    const lines = [["Section", "Field", "Value"].map(cell).join(",")];

    for (const { title, rows } of sections) {
        for (const row of rows ?? []) {
            if (!row || row.length === 0) continue;
            const [name, value] = row;
            const shown = value === undefined || value === null || value === "" ? NOT_VALUED : value;
            lines.push([title, name, shown].map(cell).join(","));
        }
    }

    return "\uFEFF" + lines.join("\r\n");
}

//==================================================================
// Saves text as a file by putting it in a temporary link and clicking it.
// Takes the file name and the text.
//==================================================================

export function downloadCsv(filename, text) {
    const url = URL.createObjectURL(new Blob([text], { type: "text/csv;charset=utf-8" }));
    const a = document.createElement("a");
    a.href = url;
    a.download = filename;
    a.click();
    URL.revokeObjectURL(url);
}
