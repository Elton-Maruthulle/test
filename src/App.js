import React, { useEffect, useState } from "react"; // import React hooks
import { auth, logout } from "./firebase";          // import auth and logout functions
import LoginPage from "./components/Login";         // import LoginPage component
import Navbar from "./components/Navbar";           // import Navbar
import Footer from "./components/Footer";           // import Footer
import TeacherDashboard from "./components/TeacherDashboard"; // import TeacherDashboard
import StudentDashboard from "./components/StudentDashboard"; // import StudentDashboard

export default function App() {
  const [user, setUser] = useState(null);
  const [role, setRole] = useState(null);

  useEffect(() => {
    const unsubscribe = auth.onAuthStateChanged((u) => {
      setUser(u);
      if (!u) return setRole(null);
      setRole(u.displayName ? "teacher" : "student");
    });
    return () => unsubscribe();
  }, []);

  // Show the combined login page if not logged in
  if (!user) {
    return <LoginPage />;
  }

  return (
    <div className="w-full min-h-screen flex flex-col">
      <Navbar user={user} logout={logout} />

      <div className="flex-1 w-full p-6">
        {role === "teacher" && <TeacherDashboard />}
        {role === "student" && <StudentDashboard />}
      </div>

      <Footer />
    </div>
  );
}
