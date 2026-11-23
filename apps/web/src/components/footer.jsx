export default function Footer() {
    return (
        <footer>
            <p className="footer-header">AGENTIC LENDER</p>
            <div className="footer-credits-div">
                <div className="credits-pair">
                    <p className="credit-a">AL-Mobile:</p>
                    <p className="credit-b">
                        <a href="https://www.linkedin.com/in/luka-puskaric-012882435/">Luka Puskaric</a>
                    </p>
                </div>
                <div className="credits-pair">
                    <p className="credit-a">AL-Web:</p>
                    <p className="credit-b">
                        <a href="https://www.linkedin.com/in/victor-obiejesi-b5232b333/">Victor Obiejesi</a>
                    </p>
                </div>
                <div className="credits-pair">
                    <p className="credit-a">AL-Core:</p>
                    <p className="credit-b">
                        <a href="https://www.linkedin.com/in/jakorl/">Jakub Orlowski</a>
                    </p>
                </div>
                <div className="credits-pair">
                    <p className="credit-a">AL-AI Engine:</p>
                    <p className="credit-b">
                        <a href="https://www.linkedin.com/in/adam-o-neill-99215b214/">Adam O’Neill</a>
                    </p>
                </div>
            </div>
            <div className="flex justify-center">
                <a href="https://github.com/JakOrl/Agentic_Lender">
                    <img src="icons/github-logo.svg" alt="github-logo" className="github-logo"/>
                </a>
            </div>
        </footer>
    )
}