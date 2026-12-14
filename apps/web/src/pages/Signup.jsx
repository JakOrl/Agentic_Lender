//==================================================================
// Signup (page)
// The Add Staff Member page, reachable only by underwriters. Creates a new
// broker or underwriter account by posting to Core's /users endpoint.
// Checks the password length and that both passwords match before sending.
//==================================================================

import { useNavigate, Link } from "react-router-dom";
import Footer from "../components/footer";
import { useState } from "react";
import { apiPost } from "../services/api"

//==================================================================
// Renders the account creation form and holds its state: name, email,
// password, repeated password, chosen role, messages and a submitting flag.
//==================================================================

export default function Signup() {
  const navigate = useNavigate();
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [repeat, setRepeat] = useState("");
  const [role, setRole] = useState("");
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");
  const [submitting, setSubmitting] = useState(false);

  //==================================================================
  // Validates the passwords, posts the new account to Core and clears the
  // form on success. Redirects to login if the session has expired and shows
  // a clear message if the user is not an underwriter.
  //==================================================================
  
  async function handleSubmit(e) {
    e.preventDefault();
    setError("");
    setSuccess("");

    if (password.length < 6) {
      setError("Password must be at least 6 characters.")
      return;
    }
    if (password !== repeat) {
      setError("Passwords do not match.");
      return;
    }

    setSubmitting(true);
    try {
      const created = await apiPost("/users", { email, password, name, role });
      setSuccess(`Created ${created.role} account for ${created.email}.`);
      setName("");
      setEmail("");
      setPassword("");
      setRepeat("");
      setRole("");
    } catch (err) {
      if (err.status === 401 || err.message === "Not signed in") {
        navigate("/login");
      } else if (err.status === 403) {
        setError("Only underwriters can create accounts.");
      } else {
        setError(err.message);
      }
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div>
      <div className="long-scrolling-path">
        <div className="login-floating-div">
          <div className="login-left order-last lg:order-first">
            <div className="signup-gif">
                <img src="/gifs/rain-shelter.webp" alt="" aria-hidden="true"
                    className="absolute inset-0 w-full h-full object-cover object-center pointer-events-none" />
            </div>
          </div>

          <div className="login-right">
            <h1>Add Staff Member</h1>

            <form className="landing_inputs" id="signup-form" onSubmit={handleSubmit}>
              <div className="input-signup">
                <img src="/icons/profile.svg" alt="person" className="input_image"/>
                <label htmlFor="signup-name" className="input_label">Name</label>
                <input
                  id="signup-name"
                  type="text"
                  className="input_text"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  required
                />
              </div>

              <div className="input-signup">
                <img src="/icons/envelope.svg" alt="envelope" className="input_image"/>
                <label htmlFor="signup-email" className="input_label">Email</label>
                <input 
                  id="signup-email" 
                  type="email" 
                  className="input_text"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  required
                />
              </div>

              <div className="input-signup">
                <img src="/icons/padlock.svg" alt="padlock" className="input_image"/>
                <label htmlFor="signup-password" className="input_label">Password</label>
                <input 
                  id="signup-password"
                  type="password" 
                  className="input_text"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  required
                />
              </div>

              <div className="input-signup">
                <img src="/icons/padlock.svg" alt="padlock" className="input_image"/>
                <label htmlFor="repeat-signup-password" className="input_label">Repeat</label>
                <input 
                  id="repeat-signup-password"
                  type="password" 
                  className="input_text"
                  value={repeat}
                  onChange={(e) => setRepeat(e.target.value)}
                  required
                />
              </div>

              <div className="radio-div">
                  <input 
                    type="radio" 
                    id="broker" 
                    name="role" 
                    value="broker" 
                    className="radio"
                    checked={role === "broker"}
                    onChange={() => setRole("broker")}
                    required
                  />
                  <label htmlFor="broker" className="radio_text">Broker</label>

                  <input 
                    type="radio" 
                    id="underwriter" 
                    name="role" 
                    value="underwriter" 
                    className="radio"
                    checked={role === "underwriter"}
                    onChange={() => setRole("underwriter")}
                    required
                  />
                  <label htmlFor="underwriter" className="radio_text">Underwriter</label>
              </div>
            </form>

            {error && <p role="alert">{error}</p>}
            {success && <p role="status">{success}</p>}

            <div>
              <button 
                type="submit"
                form="signup-form"
                className="action-button-login"
                disabled={submitting}
              >
                {submitting ? "Creating..." : "Create Account"}
              </button>
            </div>
              
            <div className="navbar-2-items">
              <Link to="/pipeline" className="navbar-item py-4 lg:py-0">Back To Pipeline</Link>
              <Link to="/landing-page" className="navbar-item py-4 lg:py-0">See Homepage?</Link>
            </div>
          </div>
        </div>
      </div>
      
      <Footer />
    </div>
  );
}