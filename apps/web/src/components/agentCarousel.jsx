//==================================================================
// AgentCarousel (landing page component)
// The sliding carousel on the landing page that introduces the four AI agents:
// Affordability, Valuation, Market & Macro Researcher and Underwriting
// Strategist. Each card pairs an animated portrait (drawn by CanvasFrame)
// with the agent's name and a plain-English description. Previous and next
// buttons slide between the cards, wrapping round at either end.
//==================================================================


import { useState } from "react";
import { ChevronLeft, ChevronRight } from "react-feather";
import CanvasFrame from "./canvasFrame";

//==================================================================
// The content for the four carousel cards: heading, description, the
// animation frame folder and count, and the styling that crops and
// positions each agent's portrait
//==================================================================

const AGENT_CARDS = [
    {
        beforeHeading: "AGENT 1:",
        heading: "Affordability Agent",
        description: "Checks whether the borrower can comfortably repay the loan, even if interest rates rise or their budget tightens.",
        gifClass: "agent-gif-1",
        frameSrc: "/frames/agent-1",
        frameCount: 56,
        imgClass: "left-1/2 top-1/2 w-[90%] [clip-path:inset(13%_12%_11%_12%)]",
    },
    {
        beforeHeading: "AGENT 2:",
        heading: "Valuation Agent",
        description: "Checks whether the property is worth what the seller is asking, and works out the true loan-to-value ratio.",
        gifClass: "agent-gif-2",
        frameSrc: "/frames/agent-2",
        frameCount: 67,
        imgClass: "left-1/2 top-[calc(50%+0.25rem)] w-[95%] [clip-path:inset(16%_20%_17%_20%)]",
    },
    {
        beforeHeading: "AGENT 3:",
        heading: "Market & Macro Researcher",
        description: "Looks up the latest central bank rate and mortgage market trends, so the decision reflects current conditions.",
        gifClass: "agent-gif-3",
        frameSrc: "/frames/agent-3",
        frameCount: 75,
        imgClass: "left-[calc(50%-0.875rem)] top-[calc(50%+0.75rem)] w-[140%] [clip-path:inset(12%_22%_15%_31%)]",
    },
    {
        beforeHeading: "AGENT 4:",
        heading: "Underwriting Strategist",
        description: "Weighs the other agents’ findings, decides to approve, approve with conditions or decline, and writes to explain why.",
        gifClass: "agent-gif-4",
        frameSrc: "/frames/agent-4",
        frameCount: 23,
        imgClass: "left-1/2 top-[calc(50%+0.375rem)] w-[76%] [clip-path:inset(7%_6%_9%_6%)]",
    },
];


const IMG_BASE =
    "absolute -translate-x-1/2 -translate-y-1/2 max-w-none";

//==================================================================
// Renders the carousel. Keeps track of which card is showing and slides
// the whole row sideways so that card sits in the middle. Takes no props.
//==================================================================

export default function AgentCarousel() {
    const [current, setCurrent] = useState(0);


    const prev = () =>
        setCurrent((c) => (c === 0 ? AGENT_CARDS.length - 1 : c - 1));


    const next = () =>
        setCurrent((c) => (c === AGENT_CARDS.length - 1 ? 0 : c + 1));

    return (
        <div id="landing-page-agents-section" className="landing-page-agents-section">
            <div
                className="agent-carousel"
                style={{
                    transform: `translateX(calc(50% - 20em - ${current} * (40em + 1.5rem)))`,
                }}
            >
                {AGENT_CARDS.map((card, i) => (
                    <div key={card.heading} className="agent-card">
                        <div className="div-black-background">
                            <div className={card.gifClass}>
                                <CanvasFrame
                                    src={card.frameSrc}
                                    frameCount={card.frameCount}
                                    fps={25}
                                    className={`${IMG_BASE} ${card.imgClass}`}
                                />
                            </div>
                        </div>

                        <div>
                            <div className="agent-heading-div">
                                <p className="agent-heading-before">
                                    {card.beforeHeading}
                                </p>
                                <p className="agent-heading">{card.heading}</p>
                            </div>

                            <p className="description">{card.description}</p>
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
