import { useNavigate, Link } from "react-router-dom";

export default function LandingPage() {
    return (
        <div >
            
            <div className="landing-page-section-1">
                <div className="scrolling-path">
                    <div className="scrolling-row-sticky">
                        <div className="tagline-div">
                            <p className="tagline-main">There's No Secret To {" "}
                            <span className="tagline-keyword">Speed.</span></p>
                        </div>
                    </div>
                </div>
            </div>

            <div className="scrolling-row-absolute">
                <div className="logo-title-div">
                    <div className="logo-shadow">
                        <div className="logo" role="img" aria-label="house" />
                    </div>
                    <p className="title">AGENTIC LENDER</p>
                </div>

                <div className="navbar">
                    <a href="" className="navbar-item">About</a>
                    <a href="" className="navbar-item">Features</a>
                    <a href="" className="navbar-item">Agents</a>
                </div>

                <div className="action-button-div">
                    <Link to="/login" className="action-button-login">Login</Link>
                    <Link to="/signup" className="action-button-signup">Sign Up</Link>
                </div>
            </div>

            <div className="section-1-transition"></div>

            <div className="landing-page-about-section">
                <div className="about-left">
                    <h1>ABOUT</h1>
                    <div className="point-description-div">
                        <div className="paragraph-point" />
                        <p className="description">
                            Securing a mortgage or home equity line of credit (HELOC) is traditionally slow, paper-heavy, and
                            opaque. Financial institutions face significant underwriting overheads, while downstream loan activities
                            and secondary-market sales require costly manual reconciliations between banks, title registries, and .brokers
                        </p>
                    </div>

                    <div className="point-description-div">
                        <div className="paragraph-point" />
                        <p className="description">
                            FinTech pioneers such as Figure have demonstrated that placing loan
                            origination on a distributed ledger cuts settlement times from weeks to minutes while creating a single,
                            tamper-proof source of truth. By combining automated property valuation models (AVM) with multi-
                            agent AI committees and smart contracts, lending institutions can automate applicant creditworthiness,
                            appraise fair collateral values, and mint verifiable digital credit agreements.
                        </p>
                    </div>

                    <div className="point-description-div">
                        <div className="paragraph-point" />
                        <p className="description">
                            AL-Web is where mortgage brokers and bank underwriting officers manage the loan pipeline, read every AI committee 
                            deliberation, and sign off on-chain, with tamper-proof records at the end.
                        </p>
                    </div>
                </div>
                <div className="about-right">
                </div>
            </div>
            
        </div>
    )
}