//==================================================================
// AgentPanel (audit console building blocks)
// Small shared pieces used by the Audit Console to display what each AI agent
// produced: an animated agent portrait next to a table card, rows that list
// the agent's reasoning, and a row that dumps its raw saved output. The
// portraits are looked up by agent number (1 to 4) and drawn by CanvasFrame.
//==================================================================

import Notes from "./notes";
import CanvasFrame from "./canvasFrame";
import { Card, Row } from "./table";
import { label, NOT_VALUED } from "../utils/format";

const IMG_BASE = "absolute -translate-x-1/2 -translate-y-1/2 max-w-none";

//==================================================================
// Animation settings for each agent number: where its frames live, how
// many there are and the classes that crop and place the portrait
//==================================================================
const AGENT_FRAMES = {
    1: { src: "/frames/agent-1",
        imgClass: "left-1/2 top-1/2 w-[80%] [clip-path:inset(13%_12%_11%_12%)] opac-animation",
        frameCount: 56 },
    2: { src: "/frames/agent-2",
        imgClass: "left-1/2 top-[calc(50%+4px)] w-[90%] [clip-path:inset(16%_20%_17%_20%)] opac-animation",
        frameCount: 67 },
    3: { src: "/frames/agent-3",
        imgClass: "left-[calc(50%-10px)] top-[calc(50%+12px)] w-[130%] [clip-path:inset(12%_22%_15%_31%)] opac-animation",
        frameCount: 75 },
    4: { src: "/frames/agent-4",
        imgClass: "left-1/2 top-[calc(50%+6px)] w-[70%] [clip-path:inset(7%_6%_9%_6%)] opac-animation",
        frameCount: 23 },
};

//==================================================================
// Draws the animated portrait for one agent. Takes the agent number
// (1 to 4) and returns the framed animation.
//==================================================================
function AgentFrame({ agent }) {
    const { src, imgClass, frameCount } = AGENT_FRAMES[agent];
    return (
        <div className="audit-console-frame">
        <CanvasFrame src={src} frameCount={frameCount} fps={25} className={`${IMG_BASE} ${imgClass}`} />
        </div>
    );
}

//==================================================================
// ListRow: one table row showing a list of notes, or the words
// "None recorded" when the list is empty. Takes the row label (k) and items.
//==================================================================
export function ListRow({ k, items }) {
    return (
        <Row k={k}>
        {items.length > 0 ? <Notes items={items} /> : "None recorded"}
        </Row>
    );
}

//==================================================================
// ReasoningRows: the rows every agent has in common (recommendation,
// summary, concerns, risk flags, assumptions and evidence cited). Takes the
// agent's view object.
//==================================================================
export function ReasoningRows({ view }) {
    return (
        <>
        <Row k="recommendation">{label(view.recommendation)}</Row>
        <Row k="summary">{view.summary || NOT_VALUED}</Row>
        <ListRow k="concerns" items={view.concerns} />
        <ListRow k="risk flags" items={view.riskFlags} />
        <ListRow k="assumptions" items={view.assumptions} />
        <Row k="evidence cited">{view.evidenceIds.length ? view.evidenceIds.join(", ") : "None recorded"}</Row>
        </>
    );
}

//==================================================================
// AgentPanel: lays out a table card and the agent's animated portrait
// side by side. Takes the agent number, a title, the card rows as children,
// and frameFirst to put the portrait on the left. Agents 3 and 4 get the
// blue card styling.
//==================================================================
export function AgentPanel({ agent, title, frameFirst = false, children }) {
    const blue = agent === 3 || agent === 4;
    const frame = (
        <div
        className={
            blue
            ? "sticky top-4 self-start blue-card-shadow p-3 h-90 bg-accentGray light:black-card-shadow light:bg-mainBlueFaded"
            : "sticky top-4 self-start white-card-shadow light:black-card-shadow p-3 h-90"
        }
        >
        <AgentFrame agent={agent} />
        </div>
    );

    return (
        <div className="grid grid-cols-2 gap-4 items-start my-4">
        {frameFirst && frame}
        <Card heading={title}>{children}</Card>
        {!frameFirst && frame}
        </div>
    );
}

//==================================================================
// RawOutput: a row with a collapsible view of the agent's complete saved
// data as formatted JSON, or "Not saved" if there is none. Takes the section.
//==================================================================
export function RawOutput({ section }) {
    return (
        <Row k="raw saved output">
        {section ? (
            <details>
            <summary>show saved fields</summary>
            <pre className="text-xs overflow-auto max-h-80">{JSON.stringify(section, null, 2)}</pre>
            </details>
        ) : (
            "Not saved"
        )}
        </Row>
    );
}