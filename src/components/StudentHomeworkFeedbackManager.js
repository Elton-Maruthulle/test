import React, { useState, useEffect } from "react";
import { db } from "../firebase";
import { collection, doc, getDocs, getDoc, updateDoc, addDoc } from "firebase/firestore";
import axios from "axios";
import './styles/StudentHomeworkFeedbackManager.css';

// Cloudinary config
const CLOUDINARY_URL = "https://api.cloudinary.com/v1_1/dwnjzqiwo/upload";
const UPLOAD_PRESET = "student_homework"; // unsigned preset

// Badge rules
const badgeRules = [
  { id: "firstHomework", name: "First Homework!", icon: "🎉", check: (student) => (student.completedHomework?.length || 0) >= 1 },
  { id: "streak3", name: "3 in a Row", icon: "🔥", check: (student) => hasStreak(student, 3) },
  { id: "highAchiever", name: "High Achiever", icon: "🏅", check: (student) => getAverageGrade(student) >= 90 },
  { id: "consistent", name: "Consistency", icon: "📚", check: (student) => (student.completedHomework?.length || 0) >= 10 },
];

// Helper: streak detector
function hasStreak(student, streakLength) {
  if (!student.completedHomework) return false;
  let streak = 0;
  const sorted = [...student.completedHomework].sort((a, b) => new Date(a.completedDate) - new Date(b.completedDate));
  for (let i = 0; i < sorted.length; i++) {
    streak++;
    if (streak >= streakLength) return true;
  }
  return false;
}

// Helper: average grade
function getAverageGrade(student) {
  if (!student.completedHomework) return 0;
  const grades = student.completedHomework
    .map(hw => parseFloat(hw.teacherGrade))
    .filter(g => !isNaN(g));
  if (!grades.length) return 0;
  return grades.reduce((a, b) => a + b, 0) / grades.length;
}

export default function StudentHomeworkFeedbackManager({ classId }) {
  const [students, setStudents] = useState([]);
  const [selectedStudentId, setSelectedStudentId] = useState(null);
  const [studentData, setStudentData] = useState(null);
  const [feedbacks, setFeedbacks] = useState({});
  const [files, setFiles] = useState({});

  // Fetch all students in this class
  useEffect(() => {
    if (!classId) return;
    const fetchStudents = async () => {
      const snap = await getDocs(collection(db, "classes", classId, "students"));
      setStudents(snap.docs.map(d => ({ id: d.id, ...d.data() })));
    };
    fetchStudents();
  }, [classId]);

  // Fetch selected student data
  useEffect(() => {
    if (!selectedStudentId) return;
    const fetchStudent = async () => {
      const studentRef = doc(db, "classes", classId, "students", selectedStudentId);
      const studentSnap = await getDoc(studentRef);
      if (studentSnap.exists()) {
        const data = studentSnap.data();
        setStudentData(data);

        // Initialize feedbacks
        const initialFeedbacks = {};
        (data.completedHomework || []).forEach(hw => {
          initialFeedbacks[hw.date] = { 
            text: hw.teacherFeedback || "", 
            file: hw.teacherFileUrl || "", 
            grade: hw.teacherGrade || "" 
          };
        });
        setFeedbacks(initialFeedbacks);

        // Auto-assign badges
        checkAndAwardBadges(studentRef, data);
      }
    };
    fetchStudent();
  }, [selectedStudentId]);

  const checkAndAwardBadges = async (studentRef, student) => {
    const newBadges = [...(student.badges || [])];
    badgeRules.forEach(rule => {
      if (!newBadges.find(b => b.id === rule.id) && rule.check(student)) {
        newBadges.push({ id: rule.id, name: rule.name, icon: rule.icon, date: new Date().toISOString() });
      }
    });
    if (newBadges.length !== (student.badges || []).length) {
      await updateDoc(studentRef, { badges: newBadges });
      setStudentData(prev => ({ ...prev, badges: newBadges }));
    }
  };

  const handleFeedbackChange = (hwDate, field, value) => {
    setFeedbacks(prev => ({ ...prev, [hwDate]: { ...prev[hwDate], [field]: value } }));
  };

  const handleFileChange = (hwDate, file) => {
    setFiles(prev => ({ ...prev, [hwDate]: file }));
  };

  const saveFeedback = async (hwDate) => {
    if (!selectedStudentId) return;

    let fileUrl = feedbacks[hwDate]?.file || "";
    const file = files[hwDate];

    if (file) {
      const formData = new FormData();
      formData.append("file", file);
      formData.append("upload_preset", UPLOAD_PRESET);
      const res = await axios.post(CLOUDINARY_URL, formData);
      fileUrl = res.data.secure_url;
    }

    const studentRef = doc(db, "classes", classId, "students", selectedStudentId);
    const studentSnap = await getDoc(studentRef);
    if (!studentSnap.exists()) return;

    const student = studentSnap.data();
    const updatedCompletedHomework = (student.completedHomework || []).map(hw => {
      if (hw.date === hwDate) {
        return { 
          ...hw, 
          teacherFeedback: feedbacks[hwDate]?.text || "",
          teacherFileUrl: fileUrl,
          teacherGrade: feedbacks[hwDate]?.grade || ""
        };
      }
      return hw;
    });

    await updateDoc(studentRef, { completedHomework: updatedCompletedHomework });

    // Add notification
    const notifRef = collection(db, "classes", classId, "students", selectedStudentId, "notifications");
    await addDoc(notifRef, {
      message: `New feedback (with file and grade) for homework assigned on ${hwDate}`,
      date: new Date().toLocaleString(),
      read: false
    });

    // Re-check badges
    checkAndAwardBadges(studentRef, { ...student, completedHomework: updatedCompletedHomework });

    alert("Feedback, grade, file saved & student notified!");
    setFiles(prev => ({ ...prev, [hwDate]: null }));
    setFeedbacks(prev => ({ ...prev, [hwDate]: { ...prev[hwDate], file: fileUrl } }));
  };

  if (!students.length) return <p>No students in this class.</p>;

  return (
    <div className="feedback-manager">
      <h2>Student Homework & Feedback</h2>

      <div className="student-select">
        <label>Select Student: </label>
        <select onChange={e => setSelectedStudentId(e.target.value)} value={selectedStudentId || ""}>
          <option value="">--Select--</option>
          {students.map(s => (
            <option key={s.id} value={s.id}>{s.name}</option>
          ))}
        </select>
      </div>

      {studentData && (
        <div className="mt-4">
          <h3>{studentData.name} - Completed Homework</h3>

          {/* Badge Display */}
          <div className="badges-display">
            {studentData.badges?.length ? (
              studentData.badges.map(b => (
                <span key={b.id} className="badge">{b.icon} {b.name}</span>
              ))
            ) : (
              <p>No badges yet.</p>
            )}
          </div>

          <div className="completed-homework-container">
            {(studentData.completedHomework || []).map(hw => (
              <div key={hw.date} className="completed-homework-item">
                <p><strong>Date Assigned:</strong> {hw.date}</p>
                <p><strong>Completed On:</strong> {hw.completedDate}</p>

                <ul className="questions-list">
                  {hw.questions?.map(qId => (
                    <li key={qId}>{qId}</li>
                  ))}
                </ul>

                {hw.fileUrl && (
                  <button
                    onClick={() => window.open(hw.fileUrl, "_blank")}
                    className="view-submission-btn"
                  >
                    View Student Submission
                  </button>
                )}

                <div className="feedback-section">
                  <textarea
                    value={feedbacks[hw.date]?.text}
                    onChange={e => handleFeedbackChange(hw.date, "text", e.target.value)}
                    rows={3}
                    placeholder="Add feedback..."
                  />
                  <input 
                    type="text"
                    value={feedbacks[hw.date]?.grade || ""}
                    onChange={e => handleFeedbackChange(hw.date, "grade", e.target.value)}
                    placeholder="Enter grade (e.g., 85 or B+)"
                    className="grade-input"
                  />
                  <input 
                    type="file" 
                    onChange={e => handleFileChange(hw.date, e.target.files[0])} 
                    className="mt-1"
                  />
                  <button 
                    onClick={() => saveFeedback(hw.date)} 
                    className="save-feedback-btn"
                  >
                    Save Feedback, Grade & File
                  </button>
                </div>

                {hw.teacherFileUrl && (
                  <div className="teacher-file mt-1">
                    <strong>Feedback File:</strong>{" "}
                    <button
                      onClick={() => window.open(hw.teacherFileUrl, "_blank")}
                      className="view-submission-btn"
                    >
                      View
                    </button>
                  </div>
                )}

                {hw.teacherGrade && (
                  <p className="teacher-grade"><strong>Grade:</strong> {hw.teacherGrade}</p>
                )}
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
