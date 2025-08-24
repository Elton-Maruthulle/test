import React, { useState, useEffect } from "react";
import { db } from "../firebase";
import "./styles/AssessmentRecorder.css";
import { collection, getDocs, doc, getDoc, updateDoc } from "firebase/firestore";

export default function AssessmentRecorder({ classId }) {
  const [students, setStudents] = useState([]);
  const [questions, setQuestions] = useState([]);
  const [selectedStudent, setSelectedStudent] = useState("");
  const [struggles, setStruggles] = useState([]);
  const [openTopics, setOpenTopics] = useState({});
  const [openSubtopics, setOpenSubtopics] = useState({});

  useEffect(() => {
    const fetchData = async () => {
      const sSnap = await getDocs(collection(db, "classes", classId, "students"));
      setStudents(sSnap.docs.map((d) => ({ id: d.id, ...d.data() })));

      const qSnap = await getDocs(collection(db, "classes", classId, "questionBank"));
      setQuestions(qSnap.docs.map((d) => ({ id: d.id, ...d.data() })));
    };
    fetchData();
  }, [classId]);

  const recordAssessment = async () => {
    if (!selectedStudent) {
      alert("Please select a student first.");
      return;
    }

    try {
      const studentRef = doc(db, "classes", classId, "students", selectedStudent);
      const studentDoc = await getDoc(studentRef);

      if (!studentDoc.exists()) {
        console.error("Student not found!");
        return;
      }

      const previousAssessments = studentDoc.data().assessments || [];

      await updateDoc(studentRef, {
        struggles,
        assessments: [
          ...previousAssessments,
          {
            date: new Date().toLocaleDateString(),
            timestamp: new Date().toISOString(),
            struggles,
          },
        ],
      });

      setStruggles([]);
      alert("Assessment saved successfully!");
    } catch (err) {
      console.error("Error saving assessment:", err);
    }
  };

  // Group questions by topic → subtopic
  const groupedQuestions = questions.reduce((acc, q) => {
    if (!acc[q.topic]) acc[q.topic] = {};
    if (!acc[q.topic][q.subtopic]) acc[q.topic][q.subtopic] = [];
    acc[q.topic][q.subtopic].push(q);
    return acc;
  }, {});

  const toggleSubtopic = (subQuestions) => {
    const allIds = subQuestions.map((q) => q.id);
    const allSelected = allIds.every((id) => struggles.includes(id));

    if (allSelected) {
      setStruggles(struggles.filter((id) => !allIds.includes(id)));
    } else {
      setStruggles([...new Set([...struggles, ...allIds])]);
    }
  };

  return (
    <div className="assessment-recorder">
      <h2>Record Assessment</h2>

      {/* Student dropdown */}
      <select
        onChange={(e) => setSelectedStudent(e.target.value)}
        value={selectedStudent}
        className="mb-3 border p-2 rounded"
      >
        <option value="">Select Student</option>
        {students.map((s) => (
          <option key={s.id} value={s.id}>
            {s.name}
          </option>
        ))}
      </select>

      {/* Questions grouped by topic/subtopic */}
      <h3>Mark Struggled Questions:</h3>
      <div className="question-list">
        {Object.entries(groupedQuestions).map(([topic, subtopics]) => (
          <div key={topic} className="topic-block">
            <div
              className="dropdown-header"
              onClick={() =>
                setOpenTopics((prev) => ({ ...prev, [topic]: !prev[topic] }))
              }
            >
              <span>{topic}</span>
              <span>{openTopics[topic] ? "▲" : "▼"}</span>
            </div>

            {openTopics[topic] &&
              Object.entries(subtopics).map(([sub, subQuestions]) => (
                <div key={sub} className="subtopic-block ml-4">
                  <div
                    className="dropdown-subheader"
                    onClick={() =>
                      setOpenSubtopics((prev) => ({
                        ...prev,
                        [`${topic}-${sub}`]: !prev[`${topic}-${sub}`],
                      }))
                    }
                  >
                    <span>{sub}</span>
                    <span>
                      {openSubtopics[`${topic}-${sub}`] ? "▲" : "▼"}
                    </span>
                  </div>

                  {openSubtopics[`${topic}-${sub}`] &&
                    subQuestions.map((q) => (
                      <div key={q.id} className="question-checkbox ml-6">
                        <input
                          type="checkbox"
                          checked={struggles.includes(q.id)}
                          onChange={(e) => {
                            if (e.target.checked)
                              setStruggles([...struggles, q.id]);
                            else
                              setStruggles(
                                struggles.filter((id) => id !== q.id)
                              );
                          }}
                        />
                        {q.question}
                      </div>
                    ))}

                  {openSubtopics[`${topic}-${sub}`] && (
                    <button
                      className="toggle-btn"
                      onClick={() => toggleSubtopic(subQuestions)}
                    >
                      Toggle All
                    </button>
                  )}
                </div>
              ))}
          </div>
        ))}
      </div>

      {/* Selected struggles summary */}
      {struggles.length > 0 && (
        <div className="mt-3 p-2 border rounded bg-gray-50">
          <h4 className="font-semibold">Selected struggles:</h4>
          <ul className="list-disc ml-6">
            {struggles.map((id) => {
              const q = questions.find((x) => x.id === id);
              return (
                <li key={id}>
                  [{q?.topic} → {q?.subtopic}] {q?.question}
                </li>
              );
            })}
          </ul>
        </div>
      )}

      {/* Save button */}
      <button
        onClick={recordAssessment}
        className="btn-save"
      >
        Save Assessment
      </button>
    </div>
  );
}
