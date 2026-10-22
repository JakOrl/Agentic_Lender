import { useParams, useNavigate } from "react-router-dom";

export default function Login() {
  const navigate = useNavigate();

  return (
    <div>
      <h1>Login</h1>

      <form className="landing_inputs">
        <div className="input">
          <img src="/email.png" alt="envelope" className="input_image"/>
          <input type="email" className="input_text"/>
        </div>
        <div className="input">
          <img src="/password.png" alt="padlock" className="input_image"/>
          <input type="password" className="input_text"/>
        </div>
        <a href="" className="login_signup_switch">Forgot Password?</a>
      </form>

      <div className="mt-6">
        <button className="progressButton" onClick={() => navigate(`/pipeline`)}>Sign In</button>
      </div>
      
    
      <div><a href="/signup" className="login_signup_switch">Create an account</a></div>
    </div>
  );
}