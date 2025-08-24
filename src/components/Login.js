import React, { useState } from "react";
import { loginWithGoogle, auth } from "../firebase";
import { signInWithEmailAndPassword } from "firebase/auth";
import "./styles/LoginPage.css";

export default function LoginPage() {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");

  const handleStudentLogin = async () => {
    try {
      await signInWithEmailAndPassword(auth, email, password);
    } catch (err) {
      setError(err.message);
    }
  };

  return (
    <div className="login-page">
      <div className="login-container">
        <h1 className="login-title">Welcome Back</h1>

        {/* Teacher Login */}
        <div className="login-card teacher-login">
          <h2>Teacher Login</h2>
          <button onClick={loginWithGoogle} className="google-btn">
            Login with Google
          </button>
        </div>

        {/* Student Login */}
        <div className="login-card student-login">
          <h2>Student Login</h2>
          <input
            type="email"
            placeholder="Email"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
          />
          <input
            type="password"
            placeholder="Password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
          />
          <button onClick={handleStudentLogin} className="student-btn">
            Login as Student
          </button>
          {error && <p className="error-msg">{error}</p>}
        </div>
      </div>
    </div>
  );
}
