import { useState } from "react";
import { ChevronLeft, ChevronRight } from "react-feather";

const AGENT_CARDS = [
    {
        beforeHeading: "AGENT 1:",
        heading: "Affordability Agent",
        description: "Checks whether the borrower can comfortably repay the loan, even if interest rates rise or their budget tightens.",
        gifClass: "agent-gif-1",
        gifSrc: "/gifs/agent-1.gif",
        imgClass: "left-1/2 top-1/2 w-[82%]",
    },
    {
        beforeHeading: "AGENT 2:",
        heading: "Valuation Agent",
        description: "Checks whether the property is worth what the seller is asking, and works out the true loan-to-value ratio.",
        gifClass: "agent-gif-2",
        gifSrc: "/gifs/agent-2.gif",
        imgClass: "left-1/2 top-[calc(50%+4px)] w-[90%]",
    },
    {
        beforeHeading: "AGENT 3:",
        heading: "Market & Macro Researcher",
        description: "Looks up the latest central bank rate and mortgage market trends, so the decision reflects current conditions.",
        gifClass: "agent-gif-3",
        gifSrc: "/gifs/agent-3.gif",
        imgClass: "left-1/2 top-[calc(50%+12px)] w-[130%]",
    },
    {
        beforeHeading: "AGENT 4:",
        heading: "Underwriting Strategist",
        description: "Weighs the other agents’ findings, decides to approve, approve with conditions or decline, and writes to explain why.",
        gifClass: "agent-gif-4",
        gifSrc: "/gifs/agent-4.gif",
        imgClass: "left-1/2 top-[calc(50%+6px)] w-[71%]",
    },
];

const IMG_BASE =
    "absolute -translate-x-1/2 -translate-y-1/2 max-w-none pointer-events-none";

export default function AgentCarousel() {
    const [current, setCurrent] = useState(0);
    const prev = () => setCurrent((c) => (c === 0 ? AGENT_CARDS.length - 1 : c - 1));
    const next = () => setCurrent((c) => (c === AGENT_CARDS.length - 1 ? 0 : c + 1));

    return (
        <div id="landing-page-agents-section" className="landing-page-agents-section">
            <div
                className="agent-carousel"
                style={{ transform: `translateX(calc(50% - 20em - ${current} * (40em + 1.5rem)))` }}
            >
                {AGENT_CARDS.map((card, i) => (
                    <div key={card.heading} className="agent-card">
                        <div className="div-black-background">
                            <div className={card.gifClass}>
                                <img
                                    src={card.gifSrc}
                                    alt=""
                                    aria-hidden="true"
                                    loading={i === 0 ? "eager" : "lazy"}
                                    className={`${IMG_BASE} ${card.imgClass}`}
                                />
                            </div>
                        </div>
                        <div>
                            <div className="agent-heading-div">
                                <p className="agent-heading-before">{card.beforeHeading}</p>
                                <p className="agent-heading">{card.heading}</p>
                            </div>
                            <p className="agent-description">{card.description}</p>
                        </div>
                    </div>
                ))}
            </div>

            <div className="carousel-button-div">
                <button onClick={prev} aria-label="Previous agent" className="carousel-button">
                    <ChevronLeft />
                </button>
                <button onClick={next} aria-label="Next agent" className="carousel-button">
                    <ChevronRight />
                </button>
            </div>
        </div>
    );
}