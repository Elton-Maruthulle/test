import React, { useState, useEffect } from "react";
import { db } from "../firebase";
import "./styles/HomeworkGenerator.css";
import { collection, getDocs, doc, updateDoc } from "firebase/firestore";

export default function HomeworkGenerator({ classId }) {
  const [questions, setQuestions] = useState([]);
  const [selectedQuestions, setSelectedQuestions] = useState([]);
  const [notes, setNotes] = useState("");
  const [dueDate, setDueDate] = useState("");

  // Fetch all questions for the class
  useEffect(() => {
    const fetchQuestions = async () => {
      const qSnap = await getDocs(collection(db, "classes", classId, "questionBank"));
      setQuestions(qSnap.docs.map((d) => ({ id: d.id, ...d.data() })));
    };
    fetchQuestions();
  }, [classId]);

  // Assign homework (manual or auto)
  const assignHomeworkToStudents = async (questionsToAssign, customNotes = "") => {
    if (!questionsToAssign.length || !dueDate)
      return alert("Select questions (or generate) and set due date");

    const sSnap = await getDocs(collection(db, "classes", classId, "students"));
    const students = sSnap.docs.map((d) => ({ id: d.id, data: d.data() }));

    for (let student of students) {
      const studentRef = doc(db, "classes", classId, "students", student.id);

      const newHw = {
        date: new Date().toLocaleDateString(),
        dueDate,
        questions: questionsToAssign,
        notes: customNotes || notes,
      };

      const newNotification = {
        id: new Date().getTime().toString() + Math.random().toString(36).substring(2),
        message: `New homework assigned! Due on ${dueDate}`,
        date: new Date().toLocaleDateString(),
        read: false,
      };

      await updateDoc(studentRef, {
        assignedHomework: [...(student.data.assignedHomework || []), newHw],
        notifications: [...(student.data.notifications || []), newNotification],
      });
    }

    alert("Homework assigned to all students!");
    setSelectedQuestions([]);
    setNotes("");
    setDueDate("");
  };

  // Handle manual assign
  const handleAssignHomework = () => {
    assignHomeworkToStudents(selectedQuestions, notes);
  };

  // Auto-generate based on struggles
  const handleAutoGenerateHomework = async () => {
    const sSnap = await getDocs(collection(db, "classes", classId, "students"));
    const students = sSnap.docs.map((d) => ({ id: d.id, data: d.data() }));

    // Collect all struggle question IDs
    let struggledIds = [];
    students.forEach((s) => {
      if (s.data.struggles) {
        struggledIds.push(...s.data.struggles);
      }
    });

    // Deduplicate
    struggledIds = [...new Set(struggledIds)];

    if (!struggledIds.length) {
      alert("No struggled topics found from assessments.");
      return;
    }

    // Pick only questions from questionBank that match struggled IDs
    const struggledQuestions = questions.filter((q) => struggledIds.includes(q.id));

    if (!struggledQuestions.length) {
      alert("No matching questions in the question bank for struggles.");
      return;
    }

    const struggledQIds = struggledQuestions.map((q) => q.id);

    await assignHomeworkToStudents(
      struggledQIds,
      "Auto-generated from student struggles"
    );
  };

  return (
    <div className="homework-generator">
      <h3 className="text-lg font-bold">Assign Homework</h3>

      <div>
        <label>Due Date: </label>
        <input
          type="date"
          value={dueDate}
          onChange={(e) => setDueDate(e.target.value)}
        />
      </div>

      <div>
        <label>Notes: </label>
        <input
          type="text"
          value={notes}
          onChange={(e) => setNotes(e.target.value)}
          placeholder="Optional notes"
        />
      </div>

      <h4>Select Questions:</h4>
      {questions.map((q) => (
        <div key={q.id} className="question-checkbox">
          <input
            type="checkbox"
            checked={selectedQuestions.includes(q.id)}
            onChange={(e) => {
              if (e.target.checked)
                setSelectedQuestions([...selectedQuestions, q.id]);
              else
                setSelectedQuestions(
                  selectedQuestions.filter((id) => id !== q.id)
                );
            }}
          />
          [{q.topic} → {q.subtopic}] {q.question}
        </div>
      ))}

      {/* Manual assign button */}
      <button
        onClick={handleAssignHomework}
        className="btn-assign"
      >
        Assign Homework
      </button>

      {/* Auto generate by struggles button */}
      <button
        onClick={handleAutoGenerateHomework}
        className="btn-assign bg-green-600 hover:bg-green-700 ml-2"
      >
        Auto-Generate from Struggled Topics
      </button>
    </div>
  );
}
