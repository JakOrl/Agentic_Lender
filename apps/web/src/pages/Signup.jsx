import { useParams, useNavigate } from "react-router-dom";

export default function Signup() {
  const navigate = useNavigate();

  return (
    <div>
      <h1>Sign Up</h1>

      <form className="landing_inputs">
        <div className="input">
          <img src="/email.png" alt="envelope" className="input_image"/>
          <input type="email" className="input_text"/>
        </div>
        <div className="input">
          <img src="/phone.png" alt="telephone" className="input_image"/>
          <input type="tel" className="input_text"/>
        </div>
        <div className="input">
          <img src="/password.png" alt="padlock" className="input_image"/>
          <input type="password" className="input_text"/>
        </div>
        <div className="input">
          <img src="/password.png" alt="padlock" className="input_image"/>
          <input type="password" className="input_text"/>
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
      
      <div><a href="/login" className="login_signup_switch">Login</a></div>
    
    </div>
  );
}