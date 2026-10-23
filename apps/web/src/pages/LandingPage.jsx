import { useNavigate, Link } from "react-router-dom";

export default function LandingPage() {
    return (
        <div>
            <div className="fixed top-6 left-0 flex items-center">
                <img src="/house-logo.png" alt="envelope" className="logo"/>
                <p className="cursor-pointer">Agentic Lender</p>
            </div>
            <div className="mt-45 flex">
                <p className="text-[53px] font-mono ml-3.5">There's No Secret To {" "}
                <span className="text-[49px] font-mono text-[#657E8D] underline">SPEED</span></p>
            </div>
            <div className="mt-10">
                <p className="text-[15px] text-[#454C51]">
                    Whether you're borrowing, brokering or underwriting, 
                </p>
                <p className="text-[15px] text-[#454C51]">
                    Agentic Lender will change the way you see mortgage lending forever.
                </p>
            </div>
        
            <div className="mt-10">
                <Link to="/login" className="progressButton">Login / Sign Up</Link>
            </div>

            <style>
                {`body {
                    background-image: url('../landing-background.jpg');
                    background-attachment: fixed;
                    background-repeat: no-repeat;
                    background-size: cover;
                    background-position: 0px -50px;
                    filter: invert(3%)
                }`}
            </style>
        </div>
    )
}