import { useNavigate, Link } from "react-router-dom";
import { useState } from "react";
import { signInWithEmailAndPassword, sendPasswordResetEmail } from "firebase/auth";
import { auth } from "../firebase";
import Footer from "../components/footer";

export default function Login() {
  const navigate = useNavigate();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");
  const [loading, setLoading] = useState(false);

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
      <h1>Login</h1>

      <form className="landing_inputs" id="login-form" onSubmit={handleSubmit}>
        <div className="input">
          <img src="/email.png" alt="envelope" className="input_image"/>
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

        <div className="input">
          <img src="/password.png" alt="padlock" className="input_image"/>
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

        <a href="#" className="login_signup_switch" onClick={handleForgot}>
          Forgot Password?
        </a>

        {error && <p role="alert" style={{ color: "crimson"}}>{error}</p>}
        {message && <p>{message}</p>}

        <div className="mt-6">
          <button type="submit" className="progressButton" disabled={loading}>
            {loading ? "Signing in..." : "Sign In"}
          </button>
        </div>
      </form>
    
      <div>
        <Link to="/signup" className="login_signup_switch">Create an account</Link>
      </div>

      <Footer />
    </div>
  );
}