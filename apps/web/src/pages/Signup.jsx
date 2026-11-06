import { useParams, useNavigate, Link } from "react-router-dom";
import Footer from "../components/footer";

export default function Signup() {
  const navigate = useNavigate();

  return (
    <div>
      <h1>Sign Up</h1>

      <form className="landing_inputs" id="signup-form">
        <div className="input">
          <img src="/email.png" alt="envelope" className="input_image"/>
          <label htmlFor="signup-email" className="input_label">Email</label>
          <input 
            id="signup-email" 
            type="email" 
            className="input_text"
            required
          />
        </div>

        <div className="input">
          <img src="/phone.png" alt="telephone" className="input_image"/>
          <label htmlFor="signup-tel" className="input_label">Tel num</label>
          <input 
            id="signup-tel"
            type="tel" 
            className="input_text"
            required
          />
        </div>

        <div className="input">
          <img src="/password.png" alt="padlock" className="input_image"/>
          <label htmlFor="signup-password" className="input_label">Password</label>
          <input 
            id="signup-password"
            type="password" 
            className="input_text"
            required
          />
        </div>

        <div className="input">
          <img src="/password.png" alt="padlock" className="input_image"/>
          <label htmlFor="repeat-signup-password" className="input_label">Repeat</label>
          <input 
            id="repeat-signup-password"
            type="password" 
            className="input_text"
            required
          />
        </div>

        <div className="mt-4">
            <input type="radio" id="broker" name="role" value="broker" className="radio"/>
            <label for="broker" className="pr-3 radio_text">I am a Broker</label>
            <input type="radio" id="underwriter" name="role" value="underwriter" className="radio ml-1"/>
            <label for="underwriter" className="radio_text">I am an Underwriter</label>
        </div>
        
      </form>

      <div className="mt-6">
        <button className="progressButton" onClick={() => navigate(`/pipeline`)}>Sign Up</button>
      </div>
      
      <div><Link to="/login" className="login_signup_switch">Login</Link></div>
    
      <Footer />
    </div>
  );
}