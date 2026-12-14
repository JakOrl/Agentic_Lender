//==================================================================
// Login (page)
// The sign-in page. Staff log in with email and password through Firebase
// Authentication and are sent to the pipeline on success. Also offers a
// password reset email and a link back to the homepage.
//==================================================================

import { useNavigate, Link } from "react-router-dom";
import { useState } from "react";
import { signInWithEmailAndPassword, sendPasswordResetEmail } from "firebase/auth";
import { auth } from "../services/firebase";
import Footer from "../components/footer";

//==================================================================
// Renders the login form and holds its state: the typed email and
// password, any error or status message, and whether a request is running.
//==================================================================

export default function Login() {
  const navigate = useNavigate();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");
  const [loading, setLoading] = useState(false);

  //==================================================================
  // Signs the user in with Firebase and goes to /pipeline. Shows a generic
  // message for wrong credentials and a different one for any other failure.
  //==================================================================

  async function handleSubmit(e) {
    e.preventDefault();
    setError("");
    setMessage("");
    setLoading(true);
    try {
      await signInWithEmailAndPassword(auth, email, password);
      navigate("/pipeline");
    } catch (err){
      setError (
        ["auth/invalid-credential", "auth/user-not-found", "auth/wrong-password"].includes(err.code)
        ? "Incorrect email or password."
        : "Could not sign in. Please try again."
      );
    } finally {
      setLoading(false);
    }
  }

  //==================================================================
  // Sends a Firebase password reset email to the typed address. Asks for
  // the email first if the field is empty.
  //==================================================================
  
  async function handleForgot(e) {
    e.preventDefault();
    if(!email) return setError("Enter your email first.");
    try {
      await sendPasswordResetEmail(auth, email);
      setError("");
      setMessage("Password reset email sent.");
    } catch {
      setError("Could not send reset email.")
    }
  }

  return (
    <div>
      <div className="long-scrolling-path">
        <div className="login-floating-div">
          <div className="login-left">
            <h1>Login</h1>

            <form className="landing_inputs mt-auto" id="login-form" onSubmit={handleSubmit}>
              <div className="input-login">
                <img src="/icons/envelope.svg" alt="envelope" className="input_image"/>
                <label htmlFor="login-email" className="input_label">Email</label>
                <input 
                  id="login-email"
                  type="email" 
                  className="input_text"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  required
                />
              </div>

              <div className="input-login">
                <img src="/icons/padlock.svg" alt="padlock" className="input_image"/>
                <label htmlFor="login-password" className="input_label">Password</label>
                <input 
                  id="login-password"
                  type="password" 
                  className="input_text" 
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  required
                />
              </div>
            </form>

            {error && <p role="alert" style={{ color: "crimson"}}>{error}</p>}
            {message && <p>{message}</p>}

            <div>
              <button type="submit" form="login-form" className="action-button-login" disabled={loading}>
                {loading ? "Logging in..." : "Login"}
              </button>
            </div>

            <div className="navbar-2-items"> 
              <a href="#" className="navbar-item py-4 lg:py-0" onClick={handleForgot}>
                Forgot Password?
              </a>
              <Link to="/landing-page" className="navbar-item py-4 lg:py-0">See Homepage?</Link>
            </div>

          </div>

          <div className="login-right">
            <div className="login-gif">
                <img src="/gifs/treehouse.webp" alt="" aria-hidden="true"
                    className="absolute inset-0 w-full h-full object-cover object-center pointer-events-none" />
            </div>
          </div>
        </div>
      </div>
      

      <Footer />
    </div>
  );
}