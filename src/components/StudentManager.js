import React, { useState, useEffect } from "react";
import { db, createStudent } from "../firebase";
import './styles/StudentManager.css';
import { collection, addDoc, getDocs, deleteDoc, doc } from "firebase/firestore";

export default function StudentManager({ classId }) {
  const [studentName, setStudentName] = useState("");
  const [studentEmail, setStudentEmail] = useState("");
  const [studentPassword, setStudentPassword] = useState("");
  const [students, setStudents] = useState([]);

  const fetchStudents = async () => {
    const snap = await getDocs(collection(db, "classes", classId, "students"));
    setStudents(snap.docs.map((doc) => ({ id: doc.id, ...doc.data() })));
  };

  useEffect(() => {
    if (classId) fetchStudents();
  }, [classId]);

  const addStudent = async () => {
    if (!studentName || !studentEmail || !studentPassword) return;
    await createStudent(studentEmail, studentPassword, studentName, classId);
    setStudentName("");
    setStudentEmail("");
    setStudentPassword("");
    fetchStudents();
  };

  const deleteStudent = async (id) => {
    await deleteDoc(doc(db, "classes", classId, "students", id));
    fetchStudents();
  };

  return (
    <div className="student-manager">
      <h2 className="mb-2 font-bold text-xl">Add Student</h2>
      <div className="student-form">
        <input
          className="input-field"
          placeholder="Name"
          value={studentName}
          onChange={(e) => setStudentName(e.target.value)}
        />
        <input
          className="input-field"
          placeholder="Email"
          value={studentEmail}
          onChange={(e) => setStudentEmail(e.target.value)}
        />
        <input
          className="input-field"
          placeholder="Password"
          type="password"
          value={studentPassword}
          onChange={(e) => setStudentPassword(e.target.value)}
        />
        <button className="btn-primary" onClick={addStudent}>
          Add Student
        </button>
      </div>

      <h3 className="mt-4 mb-2 font-semibold text-lg">Students</h3>
      <ul className="student-list">
        {students.map((s) => (
          <li key={s.id} className="student-item">
            {s.name} ({s.email})
            <button className="btn-delete" onClick={() => deleteStudent(s.id)}>
              Delete
            </button>
          </li>
        ))}
      </ul>
    </div>
  );
}
