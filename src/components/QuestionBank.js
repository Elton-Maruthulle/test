import React, { useState, useEffect } from "react";
import { db } from "../firebase";
import './styles/QuestionBank.css';
import { collection, addDoc, getDocs, deleteDoc, doc, updateDoc } from "firebase/firestore";

export default function QuestionBank({ classId }) {
  const [questions, setQuestions] = useState([]);
  const [topic, setTopic] = useState("");
  const [subtopic, setSubtopic] = useState("");
  const [questionText, setQuestionText] = useState("");
  const [sourceType, setSourceType] = useState("homework");
  const [bookName, setBookName] = useState("");
  const [pageNumber, setPageNumber] = useState("");
  const [examYear, setExamYear] = useState("");
  const [questionNumber, setQuestionNumber] = useState("");
  const [editMode, setEditMode] = useState({});
  const [expandedTopics, setExpandedTopics] = useState({});
  const [search, setSearch] = useState("");

  const fetchQuestions = async () => {
    const qSnap = await getDocs(collection(db, "classes", classId, "questionBank"));
    setQuestions(qSnap.docs.map(d => ({ id: d.id, ...d.data() })));
  };

  useEffect(() => {
    fetchQuestions();
  }, [classId]);

  const addQuestion = async () => {
    if (!topic || !subtopic || !questionText) return alert("Fill in topic, subtopic, and question");
    try {
      await addDoc(collection(db, "classes", classId, "questionBank"), {
        topic, subtopic, question: questionText, sourceType,
        bookName: sourceType === "homework" ? bookName : "",
        pageNumber: sourceType === "homework" ? pageNumber : "",
        examYear: sourceType === "pastExam" ? examYear : "",
        questionNumber: sourceType === "pastExam" ? questionNumber : "",
      });
      setTopic(""); setSubtopic(""); setQuestionText("");
      setBookName(""); setPageNumber(""); setExamYear(""); setQuestionNumber("");
      setSourceType("homework");
      fetchQuestions();
    } catch (err) {
      console.error("Error adding question:", err);
    }
  };

  const deleteQuestion = async (id) => {
    await deleteDoc(doc(db, "classes", classId, "questionBank", id));
    fetchQuestions();
  };

  const updateQuestion = async (q) => {
    const qRef = doc(db, "classes", classId, "questionBank", q.id);
    await updateDoc(qRef, q);
    setEditMode(prev => ({ ...prev, [q.id]: false }));
    fetchQuestions();
  };

  const handleEditChange = (id, field, value) => {
    setQuestions(prev => prev.map(q => q.id === id ? { ...q, [field]: value } : q));
  };

  const toggleEdit = (id) => {
    setEditMode(prev => ({ ...prev, [id]: !prev[id] }));
  };

  const toggleTopicExpand = (topic) => {
    setExpandedTopics(prev => ({ ...prev, [topic]: !prev[topic] }));
  };

  // --- Group Questions by Topic ---
  const groupedQuestions = questions.reduce((acc, q) => {
    const t = q.topic || "Uncategorized";
    if (!acc[t]) acc[t] = [];
    acc[t].push(q);
    return acc;
  }, {});

  // --- Search Filter ---
  const filterQuestions = (qs) =>
    qs.filter(q =>
      q.topic.toLowerCase().includes(search.toLowerCase()) ||
      q.subtopic.toLowerCase().includes(search.toLowerCase()) ||
      q.question.toLowerCase().includes(search.toLowerCase())
    );

  return (
    <div className="question-bank">
      <h2>📚 Question Bank</h2>

      {/* Search */}
      <input
        type="text"
        placeholder="🔍 Search questions..."
        value={search}
        onChange={(e) => setSearch(e.target.value)}
        style={{ marginBottom: "12px", width: "100%", padding: "6px" }}
      />

      {/* Add Question Form */}
      <div className="mb-4 add-question">
        <h3>Add a New Question</h3>
        <input placeholder="Topic" value={topic} onChange={(e) => setTopic(e.target.value)} />
        <input placeholder="Subtopic" value={subtopic} onChange={(e) => setSubtopic(e.target.value)} />
        <textarea placeholder="Question" value={questionText} onChange={(e) => setQuestionText(e.target.value)} />

        <select value={sourceType} onChange={(e) => setSourceType(e.target.value)}>
          <option value="homework">Homework Book</option>
          <option value="pastExam">Past Exam</option>
        </select>

        {sourceType === "homework" && <>
          <input placeholder="Book Name" value={bookName} onChange={(e) => setBookName(e.target.value)} />
          <input type="number" placeholder="Page Number" value={pageNumber} onChange={(e) => setPageNumber(e.target.value)} />
        </>}

        {sourceType === "pastExam" && <>
          <input type="number" placeholder="Exam Year" value={examYear} onChange={(e) => setExamYear(e.target.value)} />
          <input type="number" placeholder="Question Number" value={questionNumber} onChange={(e) => setQuestionNumber(e.target.value)} />
        </>}

        <button className="btn-add" onClick={addQuestion}>➕ Add Question</button>
      </div>

      {/* Existing Questions */}
      <h3>📂 Existing Questions</h3>
      <div className="existing-questions" style={{ maxHeight: "400px", overflowY: "auto" }}>
        {Object.keys(groupedQuestions).map(topic => {
          const qs = filterQuestions(groupedQuestions[topic]);
          if (!qs.length) return null;
          return (
            <div key={topic} className="topic-group">
              <div className="topic-header" onClick={() => toggleTopicExpand(topic)}>
                <h4>{topic} ({qs.length})</h4>
                <span>{expandedTopics[topic] ? "▼" : "▶"}</span>
              </div>
              {expandedTopics[topic] && (
                <div className="topic-questions">
                  {qs.map(q => (
                    <div key={q.id} className={`question-item ${editMode[q.id] ? "editing" : ""}`}>
                      <div className="question-fields">
                        <input
                          value={q.topic} onChange={(e) => handleEditChange(q.id, "topic", e.target.value)}
                          disabled={!editMode[q.id]} placeholder="Topic missing"
                        />
                        <input
                          value={q.subtopic} onChange={(e) => handleEditChange(q.id, "subtopic", e.target.value)}
                          disabled={!editMode[q.id]} placeholder="Subtopic missing"
                        />
                        <textarea
                          value={q.question} onChange={(e) => handleEditChange(q.id, "question", e.target.value)}
                          disabled={!editMode[q.id]} placeholder="Question missing"
                        />

                        {/* Display source info neatly */}
                        {q.sourceType === "homework" ? (
                          <p className="source-info">
                            📖 {q.bookName} p.{q.pageNumber}
                          </p>
                        ) : (
                          <p className="source-info">
                            📝 {q.examYear} Exam - Q{q.questionNumber}
                          </p>
                        )}
                      </div>
                      <div className="question-buttons">
                        {editMode[q.id] ? (
                          <>
                            <button className="btn-save" onClick={() => updateQuestion(q)}>💾 Save</button>
                            <button className="btn-cancel" onClick={() => toggleEdit(q.id)}>✖ Cancel</button>
                          </>
                        ) : (
                          <button className="btn-edit" onClick={() => toggleEdit(q.id)}>✏ Edit</button>
                        )}
                        <button className="btn-delete" onClick={() => deleteQuestion(q.id)}>🗑 Delete</button>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
}
