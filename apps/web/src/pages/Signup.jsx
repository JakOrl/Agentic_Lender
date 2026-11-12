import { useParams, useNavigate, Link } from "react-router-dom";
import Footer from "../components/footer";

export default function Signup() {
  const navigate = useNavigate();

  return (
    <div>
      <div className="long-scrolling-path">
        <div className="login-floating-div">
          <div className="login-left">
            <div className="signup-gif"></div>
          </div>

          <div className="login-right">
            <h1>Sign Up</h1>

            <form className="landing_inputs" id="signup-form">
              <div className="input-signup">
                <img src="/icons/email.png" alt="envelope" className="input_image"/>
                <label htmlFor="signup-email" className="input_label">Email</label>
                <input 
                  id="signup-email" 
                  type="email" 
                  className="input_text"
                  required
                />
              </div>

              <div className="input-signup">
                <img src="/icons/calling.png" alt="telephone" className="input_image"/>
                <label htmlFor="signup-tel" className="input_label">Tel num</label>
                <input 
                  id="signup-tel"
                  type="tel" 
                  className="input_text"
                  required
                />
              </div>

              <div className="input-signup">
                <img src="/icons/password.png" alt="padlock" className="input_image"/>
                <label htmlFor="signup-password" className="input_label">Password</label>
                <input 
                  id="signup-password"
                  type="password" 
                  className="input_text"
                  required
                />
              </div>

              <div className="input-signup">
                <img src="/icons/password.png" alt="padlock" className="input_image"/>
                <label htmlFor="repeat-signup-password" className="input_label">Repeat</label>
                <input 
                  id="repeat-signup-password"
                  type="password" 
                  className="input_text"
                  required
                />
              </div>

              <div className="radio-div">
                  <input type="radio" id="broker" name="role" value="broker" className="radio"/>
                  <label for="broker" className="radio_text">I am a Broker</label>
                  <input type="radio" id="underwriter" name="role" value="underwriter" className="radio"/>
                  <label for="underwriter" className="radio_text">I am an Underwriter</label>
              </div>
              
            </form>

            <div>
              <button className="action-button-login" onClick={() => navigate(`/pipeline`)}>Sign Up</button>
            </div>
              
            <div className="navbar py-2">
              <Link to="/landing-page" className="navbar-item">You're a borrower?</Link>
              <Link to="/login" className="navbar-item">Login instead?</Link>
              <Link to="/landing-page" className="navbar-item">Go back home?</Link>
            </div>
          </div>
        </div>
      </div>
      
      <Footer />
    </div>
  );
}