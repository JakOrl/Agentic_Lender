//==================================================================
// LandingPage (page)
// The public homepage. Shows the hero tagline, the top navigation with a
// login button, the About and Features sections, the agent carousel and
// the footer. If someone is signed in, their name is shown in the top bar.
//==================================================================

import { Link, useNavigate } from "react-router-dom";
import AgentCarousel from "../components/agentCarousel";
import Footer from "../components/footer";
import { onAuthStateChanged } from "firebase/auth";
import { auth } from "../services/firebase";
import { useEffect, useState } from "react";

//==================================================================
// Renders the whole homepage and keeps track of the signed-in user's
// display name so it can be shown in the top bar.
//==================================================================
export default function LandingPage() {
    const scroll_down = "< click or scroll >"
    const navigate = useNavigate();
    const [accountName, setAccountName] = useState("");

    useEffect(() => {    
            const stopListening = onAuthStateChanged(auth, async (user) => {
                if (!user) {
                    setAccountName("");
                    return;
                }
    
                setAccountName(user.displayName || user.email);
            });
    
            return () => {
                stopListening();
            };
        }, []);

    return (
        <div >
            
            <div id="landing-page-section-1" className="landing-page-section-1">
                <img 
                    src="/gifs/outerspace.webp"
                    alt="" aria-hidden="true"
                    className="absolute inset-0 -z-10 w-full h-full object-cover object-bottom pointer-events-none light:hidden"
                />
                <img
                    src="/gifs/distant-city.webp"
                    alt="" aria-hidden="true" loading="lazy"
                    className="hidden light:block absolute inset-0 -z-10 w-full h-full object-cover object-bottom pointer-events-none"
                />
                <div className="scrolling-path">
                    <div className="scrolling-row-sticky">
                        <div className="grid grid-cols-1">
                            <div className="tagline-div cursor-pointer" onClick={() => navigate(`/login`)}>
                                <div className="tagline-swap">
                                    <p className="tagline-main tagline-swap-out">AGENTIC {" "}
                                    <span className="tagline-keyword">LENDER</span></p>
                                    <p className="tagline-main tagline-swap-in">CLICK TO {" "}
                                    <span className="tagline-keyword">LOGIN</span></p>
                                </div>
                                <div className="tagline-marquee">
                                    <marquee behavior="alternate" direction="left">{scroll_down}</marquee>
                                </div>
                            </div>
                        </div>
                    </div>
                </div>
            </div>

            <div className="scrolling-row-absolute">
                <div className="middle-for-row-absolute">
                    <div className="logo-title-div">
                        <div className="logo-shadow">
                            <div className="logo" role="img" aria-label="house" />
                        </div>
                        <a href="#landing-page-section-1" className="title">AGENTIC LENDER</a>
                    </div>

                    <div className="navbar">
                        <a href="#landing-page-about-section" className="navbar-item">About</a>
                        <a href="#landing-page-features-section" className="navbar-item">Features</a>
                        <a href="#landing-page-agents-section" className="navbar-item">Agents</a>
                    </div>

                    <div className="action-button-div">
                        <Link to="/login" className="action-button-login">Login</Link>
                        <Link to="/pipeline" className="action-button-signup">Pipeline</Link>
                    </div>
                </div>

                {accountName !== "" && (
                    <div className="right-for-row-absolute hidden lg:flex">
                        <p className="text-center my-blue-text-shadow">{accountName}</p>
                        <img src="/icons/profile.svg" alt="person" className="input_image"/>
                    </div>
                )}
            </div>

            <div className="section-1-transition">
                <img
                    src="/gifs/outerspace.webp"
                    alt="" aria-hidden="true" loading="lazy"
                    className="absolute inset-x-0 top-0 h-dvh w-full -z-20 object-cover object-bottom scale-y-[-1] pointer-events-none light:hidden"
                />
                <img
                    src="/gifs/distant-city.webp"
                    alt="" aria-hidden="true" loading="lazy"
                    className="hidden light:block absolute inset-x-0 top-0 h-dvh w-full -z-20 object-cover object-bottom scale-y-[-1] pointer-events-none"
                />
            </div>

            <div className="long-scrolling-path">
                <div id="landing-page-about-section" className="landing-page-about-section">
                    <div className="about-left">
                        <h1>ABOUT</h1>
                        <div className="point-description-div">
                            <div className="paragraph-point" />
                            <p className="description">
                                Securing a mortgage or HELOC is slow, paper-heavy, and opaque. Financial institutions face significant 
                                underwriting overheads. Downstream loan activities and secondary-market sales require costly manual 
                                reconciliations between banks, title registries, and brokers.
                            </p>
                        </div>

                        <div className="point-description-div">
                            <div className="paragraph-point" />
                            <p className="description">
                                Placing loan origination on a distributed ledger cuts settlement times from weeks to minutes while 
                                creating a single, tamper-proof source of truth. By combining automated property valuation models 
                                (AVM) with multi-agent AI committees and smart contracts, lending institutions can automate applicant 
                                creditworthiness, appraise fair collateral values, and mint verifiable digital credit agreements.
                            </p>
                        </div>

                        <div className="point-description-div">
                            <div className="paragraph-point" />
                            <p className="description">
                                AL-Web is where mortgage brokers and bank underwriting officers manage the loan pipeline, read every 
                                AI committee deliberation, and sign off on-chain, with tamper-proof records at the end. There's no
                                secret to speed.
                            </p>
                        </div>
                    </div>
                    <div className="about-right">
                        <div className="about-right-gif">
                            <img
                                src="/gifs/swaying-clouds.webp"
                                alt="" aria-hidden="true" loading="lazy"
                                className="absolute inset-0 w-full h-full object-cover pointer-events-none"
                            />
                        </div>
                    </div>
                </div>
            </div>

            
            <div className="long-scrolling-path">
                <div id="landing-page-features-section" className="landing-page-features-section">
                    <div className="features-left order-last lg:order-first">
                        <div className="features-left-gif">
                            <img
                                src="/gifs/village-model.webp"
                                alt=""
                                aria-hidden="true"
                                loading="lazy"
                                className="absolute inset-0 w-full h-full object-cover lg:object-[0_2.1rem] pointer-events-none"
                            />
                            <div className="tagline-div relative opacity-0 lg:opacity-100">
                                <p className="tagline-features">FEATURES</p>
                            </div>
                        </div>
                    </div>

                    <div className="features-right">
                        <div className="tagline-div relative lg:hidden">
                                <p className="tagline-features">FEATURES</p>
                        </div>
                        <div className="feature-card">
                            <div className="feature-index">01</div>
                            <div className="feature-text">
                                <p className="feature-heading">Origination Pipeline</p>
                                <p className="description">A central queue of incoming applications, detailed by LTV threshold, 
                                    risk tier and lifecycle status.</p>
                            </div>
                        </div>
                        <div className="feature-card">
                            <div className="feature-index">02</div>
                            <div className="feature-text">
                                <p className="feature-heading">Loan File & Collateral Assessment</p>
                                <p className="description">A full dossier per application: the seller's asking price against 
                                    the ML valuation, with the borrower's complete DTI breakdown.</p>
                            </div>
                        </div>
                        <div className="feature-card">
                            <div className="feature-index">03</div>
                            <div className="feature-text">
                                <p className="feature-heading">AL-AI Audit & Deliberation Console</p>
                                <p className="description">Read the multi-agent committee's reasoning logs, see where agents 
                                    agree, and follow each individual decision trail.</p>
                            </div>
                        </div>
                        <div className="feature-card">
                            <div className="feature-index">04</div>
                            <div className="feature-text">
                                <p className="feature-heading">On-Chain Settlement & Decision Export</p>
                                <p className="description">Authorised officials sign off to mint the digital loan note, then 
                                    download PDF or CSV audit packs.</p>
                            </div>
                        </div>
                    </div>
                </div>
            </div>

            <div className="long-scrolling-path">
                <AgentCarousel />
            </div>

            <div id="bottom-of-page">
                <Footer />
            </div>
        </div>
    )
}
