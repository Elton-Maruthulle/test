import React, { useState, useEffect } from "react";
import { db, auth, logout } from "../firebase";
import { collection, doc, getDoc, getDocs, updateDoc } from "firebase/firestore";
import axios from "axios";
import { PieChart, Pie, Cell, Tooltip, Legend, ResponsiveContainer } from "recharts";
import "./styles/StudentDashboard.css";
import Clock from "./Clock";

// Cloudinary info
const CLOUDINARY_URL = "https://api.cloudinary.com/v1_1/dwnjzqiwo/upload";
const UPLOAD_PRESET = "student_homework";

export default function StudentDashboard() {
  const [studentData, setStudentData] = useState(null);
  const [questions, setQuestions] = useState([]);
  const [classId, setClassId] = useState(null);
  const [files, setFiles] = useState({});
  const [expandedSections, setExpandedSections] = useState({});

  useEffect(() => {
    const fetchStudentData = async () => {
      if (!auth.currentUser) return;

      const classesSnap = await getDocs(collection(db, "classes"));
      let foundClassId = null;
      let studentDocData = null;

      for (let cls of classesSnap.docs) {
        const studentRef = doc(db, "classes", cls.id, "students", auth.currentUser.uid);
        const studentDoc = await getDoc(studentRef);
        if (studentDoc.exists()) {
          foundClassId = cls.id;
          studentDocData = studentDoc.data();
          break;
        }
      }

      if (!studentDocData) return;

      setClassId(foundClassId);
      setStudentData(studentDocData);

      const qSnap = await getDocs(collection(db, "classes", foundClassId, "questionBank"));
      setQuestions(qSnap.docs.map(d => ({ id: d.id, ...d.data() })));
    };

    fetchStudentData();
  }, []);

  if (!auth.currentUser) return <p className="text-center mt-8">Please log in to view your dashboard.</p>;
  if (!studentData) return <p className="text-center mt-8">Loading dashboard...</p>;

  const toggleSection = (section) => {
    setExpandedSections(prev => ({ ...prev, [section]: !prev[section] }));
  };

  const getQuestionText = (qId) => {
    const q = questions.find(qq => qq.id === qId);
    return q ? `[${q.topic} → ${q.subtopic}] ${q.question}` : qId;
  };

  const handleUpload = async (hwDate) => {
    const file = files[hwDate];
    if (!file) return alert("Please select a file first");

    try {
      const formData = new FormData();
      formData.append("file", file);
      formData.append("upload_preset", UPLOAD_PRESET);

      const res = await axios.post(CLOUDINARY_URL, formData);
      const url = res.data.secure_url;

      const studentRef = doc(db, "classes", classId, "students", auth.currentUser.uid);

      const assigned = (studentData.assignedHomework || []).filter(hw => hw.date !== hwDate);
      const completed = [
        ...(studentData.completedHomework || []),
        {
          ...studentData.assignedHomework.find(hw => hw.date === hwDate),
          fileUrl: url,
          completedDate: new Date().toLocaleDateString(),
        },
      ];

      await updateDoc(studentRef, {
        assignedHomework: assigned,
        completedHomework: completed,
      });

      setStudentData({ ...studentData, assignedHomework: assigned, completedHomework: completed });
      setFiles(prev => ({ ...prev, [hwDate]: null }));

      alert("Homework uploaded successfully!");
    } catch (err) {
      console.error(err);
      alert("Upload failed. Check console.");
    }
  };

  const handleLogout = async () => {
    await logout();
    setStudentData(null);
    setClassId(null);
    setFiles({});
  };

  // Progress Chart Data
  const progressData = [
    { name: "Completed Homework", value: studentData.completedHomework?.length || 0, color: "#34d399" },
    { name: "Remaining Homework", value: studentData.assignedHomework?.length || 0, color: "#fbbf24" },
    { name: "Badges Earned", value: studentData.badges?.length || 0, color: "#f59e0b" },
    { name: "Participation Activities", value: studentData.participation?.length || 0, color: "#3b82f6" },
  ];

  const totalHomework = (studentData.completedHomework?.length || 0) + (studentData.assignedHomework?.length || 0);
  const homeworkScore = totalHomework ? (studentData.completedHomework?.length / totalHomework) : 0;
  const badgeScore = studentData.badges?.length ? Math.min(studentData.badges.length / 10, 1) : 0;
  const participationScore = studentData.participation?.length ? Math.min(studentData.participation.length / 10, 1) : 0;
  const totalScore = Math.round(((homeworkScore + badgeScore + participationScore) / 3) * 100);

  const getMotivationMessage = () => {
    if (totalScore >= 85) return "Excellent work! Keep it up! 🚀";
    if (totalScore >= 65) return "Good job! You're on the right track! 👍";
    if (totalScore >= 40) return "You're improving! Stay consistent! 💪";
    return "Let's push harder! You can do it! 🔥";
  };

  return (
    <div className="dashboard-container">
      <Clock />

      <h2 className="dashboard-title fade-in">Welcome, {studentData.name}</h2>

      {/* Motivation Section */}
      <Section
        title="Motivation & Performance"
        expanded={expandedSections.motivation}
        toggle={() => toggleSection("motivation")}
        className="fade-in"
      >
        <p className="score-text">Score: {totalScore}%</p>
        <p>{getMotivationMessage()}</p>
      </Section>

      {/* Progress Chart */}
      <Section
        title="Progress Overview"
        expanded={expandedSections.progress}
        toggle={() => toggleSection("progress")}
        className="fade-in"
      >
        <ResponsiveContainer width="100%" height={250}>
          <PieChart>
            <Pie
              data={progressData}
              dataKey="value"
              nameKey="name"
              cx="50%"
              cy="50%"
              outerRadius={80}
              label
            >
              {progressData.map((entry, index) => (
                <Cell key={index} fill={entry.color} />
              ))}
            </Pie>
            <Tooltip />
            <Legend />
          </PieChart>
        </ResponsiveContainer>
      </Section>

      {/* Virtual Mentor */}
      <Section
        title="Your Virtual Mentor 🤖"
        expanded={expandedSections.mentor}
        toggle={() => toggleSection("mentor")}
        className="fade-in"
      >
        <VirtualMentor studentData={studentData} questions={questions} />
      </Section>

      {/* Struggling Questions */}
      <Section
        title="Struggling Questions"
        expanded={expandedSections.struggles}
        toggle={() => toggleSection("struggles")}
        className="fade-in"
      >
        <ul>
          {(studentData.struggles || []).map(qId => (
            <li key={qId}>{getQuestionText(qId)}</li>
          ))}
        </ul>
      </Section>

      {/* Assigned Homework */}
      <Section
        title="Assigned Homework"
        expanded={expandedSections.assignedHomework}
        toggle={() => toggleSection("assignedHomework")}
        className="fade-in"
      >
        {(studentData.assignedHomework || []).map(hw => (
          <div key={hw.date} className="homework-card">
            <p>Date: {hw.date}</p>
            <p>Notes: {hw.notes || "No notes"}</p>
            <ul>
              {hw.questions.map(qId => (
                <li key={qId}>{getQuestionText(qId)}</li>
              ))}
            </ul>
            <input
              type="file"
              onChange={e => setFiles(prev => ({ ...prev, [hw.date]: e.target.files[0] }))}
            />
            <button className="button" onClick={() => handleUpload(hw.date)}>Upload</button>
          </div>
        ))}
      </Section>

      {/* Completed Homework */}
      <Section
        title="Completed Homework"
        expanded={expandedSections.completedHomework}
        toggle={() => toggleSection("completedHomework")}
        className="fade-in"
      >
        <div className="scrollable-content">
          {(studentData.completedHomework || []).map(ch => (
            <div key={ch.date} className="homework-card">
              <p>Date Assigned: {ch.date}</p>
              <p>Completed On: {ch.completedDate}</p>
              {ch.notes && <p>Notes: {ch.notes}</p>}
              {ch.fileUrl && (
                <a
                  href={ch.fileUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="view-submission-button"
                >
                  View Submission
                </a>
              )}
              {ch.teacherFeedback && <p><strong>Teacher Feedback:</strong> {ch.teacherFeedback}</p>}
            </div>
          ))}
        </div>
      </Section>

      {/* Teacher Notes */}
      <Section
        title="Teacher Notes"
        expanded={expandedSections.teacherNotes}
        toggle={() => toggleSection("teacherNotes")}
        className="fade-in"
      >
        <p>{studentData.teacherNotes || "No notes from teacher."}</p>
      </Section>

      {/* Achievements & Badges */}
      <Section
        title="Achievements & Badges"
        expanded={expandedSections.badges}
        toggle={() => toggleSection("badges")}
        className="fade-in"
      >
        <div className="badges-container">
          {(studentData.badges || []).length ? (
            studentData.badges.map((badge, i) => (
              <div key={i} className="badge-card">
                <p className="badge-title">{badge.name}</p>
                <p className="badge-desc">{badge.description}</p>
              </div>
            ))
          ) : (
            <p>No badges earned yet. Keep going!</p>
          )}
        </div>
      </Section>

      {/* Participation Tracker */}
      <Section
        title="Participation Tracker"
        expanded={expandedSections.participation}
        toggle={() => toggleSection("participation")}
        className="fade-in"
      >
        <p>Total Class Activities Participated: {studentData.participation?.length || 0}</p>
        <ul>
          {(studentData.participation || []).map((act, i) => (
            <li key={i}>{act}</li>
          ))}
        </ul>
      </Section>

      {/* Notifications */}
      <Section
        title="Notifications / Announcements"
        expanded={expandedSections.notifications}
        toggle={() => toggleSection("notifications")}
        className="fade-in"
      >
        {(studentData.notifications || []).length ? (
          <ul>
            {studentData.notifications.map((note, i) => (
              <li key={i}>
                <p className="notif-title">{note.title}</p>
                <p className="notif-message">{note.message}</p>
              </li>
            ))}
          </ul>
        ) : (
          <p>No new notifications.</p>
        )}
      </Section>
    </div>
  );
}

// Reusable Section Component
function Section({ title, children, expanded, toggle, className }) {
  return (
    <div className={`section-card ${className}`}>
      <h3 className="section-title" onClick={toggle}>{title} {expanded ? "▲" : "▼"}</h3>
      {expanded && <div className="section-content">{children}</div>}
    </div>
  );
}

// Virtual Mentor / AI Coach
function VirtualMentor({ studentData, questions }) {
  const [mentorMessages, setMentorMessages] = useState([]);

  useEffect(() => {
    if (!studentData) return;

    const messages = [];
    const totalHomework = (studentData.assignedHomework?.length || 0) + (studentData.completedHomework?.length || 0);
    const homeworkScore = totalHomework ? (studentData.completedHomework?.length / totalHomework) : 0;
    if (homeworkScore < 0.5) messages.push("📚 Try to complete more homework this week!");
    else messages.push("✅ Great job keeping up with your homework!");

    if (studentData.struggles?.length) {
      const topics = studentData.struggles
        .map(qId => {
          const q = questions.find(qq => qq.id === qId);
          return q ? q.topic : null;
        })
        .filter(Boolean);
      if (topics.length) messages.push(`💡 Focus on these topics: ${[...new Set(topics)].join(", ")}`);
    }

    if ((studentData.participation?.length || 0) < 3) messages.push("🗣️ Join class discussions to boost your learning!");
    else messages.push("👏 Good participation in class activities!");

    setMentorMessages(messages);
  }, [studentData, questions]);

  if (!mentorMessages.length) return null;

  return (
    <ul className="mentor-messages">
      {mentorMessages.map((msg, i) => <li key={i}>{msg}</li>)}
    </ul>
  );
}
