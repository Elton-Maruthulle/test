import React, { useState, useEffect } from "react";
import { db } from "../firebase";
import './styles/StudentHomeworkManager.css';
import { collection, doc, getDoc, getDocs, updateDoc } from "firebase/firestore";

export default function StudentHomeworkManager({ classId }) {
  const [students, setStudents] = useState([]);
  const [questions, setQuestions] = useState([]);
  const [selectedStudent, setSelectedStudent] = useState("");
  const [selectedQuestions, setSelectedQuestions] = useState([]);
  const [personalNotes, setPersonalNotes] = useState("");
  const [teacherNotes, setTeacherNotes] = useState("");
  const [newStruggle, setNewStruggle] = useState("");

  useEffect(() => {
    const fetchData = async () => {
      const sSnap = await getDocs(collection(db, "classes", classId, "students"));
      setStudents(sSnap.docs.map(d => ({ id: d.id, ...d.data() })));

      const qSnap = await getDocs(collection(db, "classes", classId, "questionBank"));
      setQuestions(qSnap.docs.map(d => ({ id: d.id, ...d.data() })));
    };
    fetchData();
  }, [classId]);

  const assignPersonalHomework = async () => {
    if (!selectedStudent) return;

    try {
      const studentRef = doc(db, "classes", classId, "students", selectedStudent);
      const studentDoc = await getDoc(studentRef);
      if (!studentDoc.exists()) return;

      const previousHomework = studentDoc.data().assignedHomework || [];
      const newHomework = {
        date: new Date().toLocaleDateString(),
        questions: selectedQuestions,
        notes: personalNotes,
        personal: true
      };

      await updateDoc(studentRef, {
        assignedHomework: [...previousHomework, newHomework],
        teacherNotes
      });

      // Update local state instantly
      setStudents(students.map(s =>
        s.id === selectedStudent
          ? { ...s, assignedHomework: [...previousHomework, newHomework], teacherNotes }
          : s
      ));

      setSelectedQuestions([]);
      setPersonalNotes("");
      alert("✅ Personal homework assigned successfully!");
    } catch (err) {
      console.error("Error assigning personal homework:", err);
    }
  };

  // Remove a struggle
  const removeStruggle = async (qId) => {
    try {
      const studentRef = doc(db, "classes", classId, "students", selectedStudent);
      const studentDoc = await getDoc(studentRef);
      if (!studentDoc.exists()) return;

      const struggles = studentDoc.data().struggles || [];
      const updatedStruggles = struggles.filter(id => id !== qId);

      await updateDoc(studentRef, { struggles: updatedStruggles });

      setStudents(students.map(s =>
        s.id === selectedStudent ? { ...s, struggles: updatedStruggles } : s
      ));
    } catch (err) {
      console.error("Error removing struggle:", err);
    }
  };

  // Add a struggle
  const addStruggle = async () => {
    if (!newStruggle) return;

    try {
      const studentRef = doc(db, "classes", classId, "students", selectedStudent);
      const studentDoc = await getDoc(studentRef);
      if (!studentDoc.exists()) return;

      const struggles = studentDoc.data().struggles || [];
      if (struggles.includes(newStruggle)) {
        alert("⚠️ This struggle is already listed for the student.");
        return;
      }

      const updatedStruggles = [...struggles, newStruggle];
      await updateDoc(studentRef, { struggles: updatedStruggles });

      setStudents(students.map(s =>
        s.id === selectedStudent ? { ...s, struggles: updatedStruggles } : s
      ));

      setNewStruggle("");
    } catch (err) {
      console.error("Error adding struggle:", err);
    }
  };

  return (
    <div>
      <h2 className="text-xl mb-2">📘 Student Struggles & Homework</h2>

      {/* Student Selector */}
      <select
        onChange={(e) => {
          setSelectedStudent(e.target.value);
          const student = students.find(s => s.id === e.target.value);
          if (student) setTeacherNotes(student.teacherNotes || "");
        }}
        value={selectedStudent}
        className="border p-2 mb-2 w-full"
      >
        <option value="">Select Student</option>
        {students.map((s) => (
          <option key={s.id} value={s.id}>{s.name}</option>
        ))}
      </select>

      {/* Main Panel */}
      {selectedStudent && (
        <div className="border p-3 mb-3">
          {/* Struggles Section */}
          <h3>⚠️ Struggling Questions</h3>
          <ul>
            {(students.find(s => s.id === selectedStudent).struggles || []).map(qId => {
              const q = questions.find(qq => qq.id === qId);
              return (
                <li key={qId} className="flex justify-between items-center bg-white rounded px-2 py-1 mb-1">
                  <span>{q ? `[${q.topic} → ${q.subtopic}] ${q.question}` : qId}</span>
                  <button
                    onClick={() => removeStruggle(qId)}
                    className="bg-red-500 text-white px-2 py-1 rounded ml-2"
                  >
                    Remove
                  </button>
                </li>
              );
            })}
          </ul>

          {/* Add struggle */}
          <div className="flex mt-2 gap-2">
            <select
              value={newStruggle}
              onChange={(e) => setNewStruggle(e.target.value)}
              className="border p-2 flex-1"
            >
              <option value="">➕ Select Question to Add</option>
              {questions.map(q => (
                <option key={q.id} value={q.id}>
                  [{q.topic} → {q.subtopic}] {q.question}
                </option>
              ))}
            </select>
            <button
              onClick={addStruggle}
              className="bg-green-500 text-white px-3 py-1 rounded"
            >
              Add
            </button>
          </div>

          {/* Assign Homework Section */}
          <h3 className="mt-4">📝 Assign Personal Homework</h3>
          <div>
            {questions.map(q => (
              <div key={q.id}>
                <input
                  type="checkbox"
                  checked={selectedQuestions.includes(q.id)}
                  onChange={(e) => {
                    if (e.target.checked) setSelectedQuestions([...selectedQuestions, q.id]);
                    else setSelectedQuestions(selectedQuestions.filter(id => id !== q.id));
                  }}
                />
                [{q.topic} → {q.subtopic}] {q.question}
              </div>
            ))}
          </div>

          <textarea
            placeholder="Personal homework notes"
            value={personalNotes}
            onChange={(e) => setPersonalNotes(e.target.value)}
            className="border p-2 mb-2 w-full"
          />

          <textarea
            placeholder="Teacher general notes"
            value={teacherNotes}
            onChange={(e) => setTeacherNotes(e.target.value)}
            className="border p-2 mb-2 w-full"
          />

          <button
            onClick={assignPersonalHomework}
            className="bg-blue-500 text-white px-2 py-1 rounded"
          >
            Save Personal Homework
          </button>

          {/* Homework History */}
          <h3 className="mt-4">📂 Homework History</h3>
          <ul>
            {(students.find(s => s.id === selectedStudent).assignedHomework || []).map((hw, idx) => (
              <li key={idx} className="bg-gray-100 rounded px-2 py-1 mb-1">
                <strong>{hw.date}</strong> – {hw.questions.length} questions  
                {hw.notes && <p className="text-sm italic">Notes: {hw.notes}</p>}
              </li>
            ))}
          </ul>
        </div>
      )}
    </div>
  );
}
