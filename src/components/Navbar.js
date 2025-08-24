import React from "react";
import './styles/navbar-footer.css';

export default function Navbar({ user, logout }) {
  return (
    <nav className="navbar w-full">
      <div className="logo">Student Helper</div>
      <div className="nav-right">
        <span>{user?.email || user?.displayName}</span>
        <button
          onClick={logout}
          className="nav-btn"
        >
          Logout
        </button>
      </div>
    </nav>
  );
}
