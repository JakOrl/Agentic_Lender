import { useState } from "react";
import { ChevronLeft, ChevronRight } from "react-feather";

export default function AgentCarousel() {
    const agentCards = [
        {
            before_heading : "AGENT 1:",
            heading: "Affordability Agent",
            description: "Checks whether the borrower can comfortably repay the loan, even if interest rates rise or their budget tightens.",
            gif_class: "agent-gif-1"
        },
        {
            before_heading : "AGENT 2:",
            heading: "Valuation Agent",
            description: "Checks whether the property is worth what the seller is asking, and works out the true loan-to-value ratio.",
            gif_class: "agent-gif-2"
        },
        {
            before_heading : "AGENT 3:",
            heading: "Market & Macro Researcher",
            description: "Looks up the latest central bank rate and mortgage market trends, so the decision reflects current conditions.",
            gif_class: "agent-gif-3"
        },
        {
            before_heading : "AGENT 4:",
            heading: "Underwriting Strategist",
            description: "Weighs the other agents’ findings, decides to approve, approve with conditions or decline, and writes to explains why.",
            gif_class: "agent-gif-4"
        },
    ]

    const [current, setCurrent] = useState(0)
    const prev = () => setCurrent((c) => (c === 0 ? agentCards.length - 1 : c - 1))
    const next = () => setCurrent((c) => (c === agentCards.length - 1 ? 0 : c + 1))

    return (
        <div id="landing-page-agents-section" className="landing-page-agents-section">
            <div
                className="agent-carousel"
                style={{ transform: `translateX(calc(50% - 20em - ${current} * (40em + 1.5rem)))` }}
            >
                {agentCards.map((card) => (
                    <div key={card.heading} className="agent-card">
                        <div className="div-black-background">
                            <div className={card.gif_class}></div>
                        </div>
                        <div>
                            <div className="agent-heading-div">
                                <p className="agent-heading-before">{card.before_heading}</p>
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
    )
}