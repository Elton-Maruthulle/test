import React, { useState, useEffect } from "react";
import ClassManager from "./ClassManager";
import StudentManager from "./StudentManager";
import QuestionBank from "./QuestionBank";
import AssessmentRecorder from "./AssessmentRecorder";
import HomeworkGenerator from "./HomeworkGenerator";
import StudentHomeworkManager from "./StudentHomeworkManager";
import StudentHomeworkFeedbackManager from "./StudentHomeworkFeedbackManager";
import TeacherAnalyticsDashboard from "./TeacherAnalyticsDashboard"; 
import { db, auth } from "../firebase";
import './styles/TeacherDashboard.css';
import { collection, query, where, getDocs, addDoc, deleteDoc, doc, orderBy } from "firebase/firestore";

export default function TeacherDashboard() {
  const [classes, setClasses] = useState([]);
  const [currentClassId, setCurrentClassId] = useState(null);
  const [activeTab, setActiveTab] = useState("students"); 
  const [students, setStudents] = useState([]);
  const [loadingStudents, setLoadingStudents] = useState(false);
  const [notifications, setNotifications] = useState([]);
  const [newNotification, setNewNotification] = useState({ title: "", message: "" });

  // Fetch classes
  const fetchClasses = async () => {
    const q = query(
      collection(db, "classes"),
      where("ownerId", "==", auth.currentUser.uid)
    );
    const snap = await getDocs(q);
    setClasses(snap.docs.map(doc => ({ id: doc.id, ...doc.data() })));
  };

  // Fetch students
  const fetchStudents = async (classId) => {
    setLoadingStudents(true);
    const sSnap = await getDocs(collection(db, "classes", classId, "students"));
    const studentData = sSnap.docs.map(doc => ({
      id: doc.id,
      ...doc.data(),
      grades: doc.data().grades || [],
      completedHomework: doc.data().completedHomework || [],
      assignedHomework: doc.data().assignedHomework || [],
      struggles: doc.data().struggles || [],
    }));
    setStudents(studentData);
    setLoadingStudents(false);
  };

  // Fetch notifications
  const fetchNotifications = async (classId) => {
    const q = query(collection(db, "classes", classId, "announcements"), orderBy("date", "desc"));
    const snap = await getDocs(q);
    setNotifications(snap.docs.map(doc => ({ id: doc.id, ...doc.data() })));
  };

  useEffect(() => {
    fetchClasses();
  }, []);

  useEffect(() => {
    if (currentClassId) {
      fetchStudents(currentClassId);
      fetchNotifications(currentClassId);
    }
  }, [currentClassId]);

  const sendNotification = async () => {
    if (!newNotification.title || !newNotification.message) return alert("Fill in both title and message");

    try {
      await addDoc(collection(db, "classes", currentClassId, "announcements"), {
        ...newNotification,
        date: new Date()
      });
      setNewNotification({ title: "", message: "" });
      fetchNotifications(currentClassId);
    } catch (err) {
      console.error(err);
      alert("Failed to send notification");
    }
  };

  const deleteNotification = async (id) => {
    try {
      await deleteDoc(doc(db, "classes", currentClassId, "announcements", id));
      fetchNotifications(currentClassId);
    } catch (err) {
      console.error(err);
      alert("Failed to delete notification");
    }
  };
  const cardColors = ["#f87171", "#60a5fa", "#34d399", "#fbbf24", "#a78bfa", "#f472b6"];


  if (!currentClassId) {
    return (
      
      <div >
        <h2 className="text-2xl mb-4">Your Classes</h2>
        <ClassManager setCurrentClassId={setCurrentClassId} refreshClasses={fetchClasses} />
        {classes.length === 0 && <p>No classes yet. Create one above.</p>}
            <div className="classes-grid">
              {classes.map((c, i) => (
                <div
                  key={c.id}
                  className="class-card"
                  style={{ backgroundColor: cardColors[i % cardColors.length] }}
                  onClick={() => setCurrentClassId(c.id)}
                >
                  {c.name}
                </div>
              ))}
            </div>
      </div>
    );
  }

  return (
    <div className="teacher-dashboard">
    <div className="p-4">
      <h2 className="text-2xl mb-4">Class Dashboard</h2>

      {/* Tabs */}
        <div className="tabs">
          {["students","questions","assessments","homework","feedback","analytics","notifications"].map((tab, i) => (
            <button
              key={tab}
              className={activeTab === tab ? "active" : ""}
              onClick={() => setActiveTab(tab)}
            >
              {tab.charAt(0).toUpperCase() + tab.slice(1)}
            </button>
          ))}
        </div>


      {/* Active Tab */}
      <div className="border p-4 rounded">
        {activeTab === "students" && <StudentManager classId={currentClassId} />}
        {activeTab === "questions" && <QuestionBank classId={currentClassId} />}
        {activeTab === "assessments" && <AssessmentRecorder classId={currentClassId} />}
        {activeTab === "homework" && (
          <>
            <HomeworkGenerator classId={currentClassId} />
            <StudentHomeworkManager classId={currentClassId} />
          </>
        )}
        {activeTab === "feedback" && <StudentHomeworkFeedbackManager classId={currentClassId} />}
        {activeTab === "analytics" && (loadingStudents ? <p>Loading analytics...</p> : <TeacherAnalyticsDashboard students={students} />)}
        {activeTab === "notifications" && (
          <div>
            <h3 className="font-bold mb-2">Send New Notification</h3>
            <input
              type="text"
              placeholder="Title"
              value={newNotification.title}
              onChange={e => setNewNotification(prev => ({ ...prev, title: e.target.value }))}
              className="border p-1 mb-2 w-full"
            />
            <textarea
              placeholder="Message"
              value={newNotification.message}
              onChange={e => setNewNotification(prev => ({ ...prev, message: e.target.value }))}
              className="border p-1 mb-2 w-full"
            />
            <button onClick={sendNotification} className="bg-green-500 text-white px-2 py-1 rounded mb-4">
              Send Notification
            </button>

            <h3 className="font-bold mb-2">Existing Notifications</h3>
            {notifications.length ? (
              <ul className="list-disc ml-5">
                {notifications.map(n => (
                  <li key={n.id} className="mb-2">
                    <p className="font-semibold">{n.title}</p>
                    <p>{n.message}</p>
                    {n.date && <p className="text-xs text-gray-500">{n.date.toDate().toLocaleString()}</p>}
                    <button
                      onClick={() => deleteNotification(n.id)}
                      className="text-red-500 text-sm mt-1"
                    >
                      Delete
                    </button>
                  </li>
                ))}
              </ul>
            ) : (
              <p>No notifications yet.</p>
            )}
          </div>
        )}
      </div>

      <button
        onClick={() => setCurrentClassId(null)}
        className="mt-4 bg-gray-300 px-2 py-1 rounded"
      >
        Back to Classes
      </button>
    </div>
    </div>
  );
}
