// src/components/TeacherAnalyticsDashboard.js
import React, { useEffect, useMemo, useState } from "react";
import { db } from "../firebase";
import { collection, getDocs } from "firebase/firestore";
import {
  ResponsiveContainer,
  BarChart,
  Bar,
  LineChart,
  Line,
  XAxis,
  YAxis,
  Tooltip,
  CartesianGrid,
  Legend,
} from "recharts";

/**
 * PROPS (either/or):
 * - classId?: string                -> fetches students & questionBank from Firestore
 * - students?: Student[]            -> uses given students directly
 * - questions?: Question[]          -> uses given question bank directly
 *
 * Student shape expected (minimum):
 * {
 *   id, name,
 *   struggles?: string[]            // array of question IDs
 *   completedHomework?: [{
 *     date: string,                 // assignment key (same as assigned "date")
 *     teacherGrade?: number|string  // "85", "85%", "B+", etc.
 *   }]
 * }
 *
 * Question shape expected (minimum):
 * { id, topic, subtopic, question }
 */

export default function TeacherAnalyticsDashboard({
  classId,
  students: studentsProp = [],
  questions: questionsProp = [],
}) {
  const [loading, setLoading] = useState(true);
  const [students, setStudents] = useState([]);
  const [questions, setQuestions] = useState([]);
  const [selectedStudentId, setSelectedStudentId] = useState("");
  const [showDebug, setShowDebug] = useState(false);

  // -------- FETCH (if classId provided and props not supplied) --------
  useEffect(() => {
    let mounted = true;

    const load = async () => {
      try {
        setLoading(true);

        // Prefer props if present; otherwise fetch when classId is provided
        const shouldFetchStudents = !studentsProp?.length && classId;
        const shouldFetchQuestions = !questionsProp?.length && classId;

        const [sSnap, qSnap] = await Promise.all([
          shouldFetchStudents
            ? getDocs(collection(db, "classes", classId, "students"))
            : Promise.resolve(null),
          shouldFetchQuestions
            ? getDocs(collection(db, "classes", classId, "questionBank"))
            : Promise.resolve(null),
        ]);

        if (!mounted) return;

        setStudents(
          studentsProp?.length
            ? studentsProp
            : sSnap
            ? sSnap.docs.map((d) => ({ id: d.id, ...d.data() }))
            : []
        );

        setQuestions(
          questionsProp?.length
            ? questionsProp
            : qSnap
            ? qSnap.docs.map((d) => ({ id: d.id, ...d.data() }))
            : []
        );
      } catch (err) {
        console.error("Analytics fetch error:", err);
        setStudents(studentsProp || []);
        setQuestions(questionsProp || []);
      } finally {
        if (mounted) setLoading(false);
      }
    };

    // If we have props, we can skip fetching and just set instantly
    if (studentsProp?.length || questionsProp?.length) {
      setStudents(studentsProp || []);
      setQuestions(questionsProp || []);
      setLoading(false);
    } else {
      // No props provided; try Firestore if classId exists
      if (classId) load();
      else {
        setStudents([]);
        setQuestions([]);
        setLoading(false);
      }
    }

    return () => {
      mounted = false;
    };
  }, [classId, studentsProp, questionsProp]);

  // -------- GRADE PARSING --------
  const parseGrade = (grade) => {
    if (grade === null || grade === undefined) return null;
    if (typeof grade === "number" && !Number.isNaN(grade)) return grade;

    const raw = String(grade).trim().toUpperCase();
    // "85%" => 85
    if (raw.endsWith("%")) {
      const n = parseFloat(raw.slice(0, -1));
      return Number.isFinite(n) ? n : null;
    }
    // "85" => 85
    if (!Number.isNaN(Number(raw))) return Number(raw);

    // Letter grades
    const MAP = {
      "A+": 98,
      A: 95,
      "A-": 92,
      "B+": 88,
      B: 85,
      "B-": 82,
      "C+": 78,
      C: 75,
      "C-": 72,
      "D+": 68,
      D: 65,
      "D-": 62,
      F: 55,
    };
    return MAP[raw] ?? null;
  };

  // Fallbacks: sometimes grades are stored under different keys; we try a few
  const extractHwGrade = (hw) => {
    const tryKeys = [
      "teacherGrade",
      "grade",
      "score",
      "mark",
      "points",
      "result",
    ];
    for (const k of tryKeys) {
      if (k in (hw || {})) {
        const parsed = parseGrade(hw[k]);
        if (parsed !== null) return parsed;
      }
    }
    return null;
  };

  // -------- INDEX & KEYS --------
  const questionIndex = useMemo(() => {
    const idx = {};
    for (const q of questions) idx[q.id] = q;
    return idx;
  }, [questions]);

  // unified assignment keys (ordered by first seen)
  const allAssignmentDates = useMemo(() => {
    const seen = new Set();
    const out = [];
    for (const s of students) {
      for (const hw of s?.completedHomework || []) {
        const key = hw?.date ?? null;
        if (!key) continue;
        if (!seen.has(key)) {
          seen.add(key);
          out.push(key);
        }
      }
    }
    return out;
  }, [students]);

  // -------- METRICS --------
  const studentAverage = (s) => {
    const grads = (s?.completedHomework || [])
      .map(extractHwGrade)
      .filter((g) => g !== null);
    if (!grads.length) return 0;
    return grads.reduce((a, b) => a + b, 0) / grads.length;
  };

  const classAveragesData = useMemo(
    () =>
      students.map((s) => ({
        name: s?.name || "—",
        average: Number(studentAverage(s).toFixed(1)),
      })),
    [students]
  );

  const classAvgOfAverages = useMemo(() => {
    if (!classAveragesData.length) return 0;
    const total = classAveragesData.reduce((a, b) => a + (b.average || 0), 0);
    return Number((total / classAveragesData.length).toFixed(1));
  }, [classAveragesData]);

  const classTrendData = useMemo(() => {
    return allAssignmentDates.map((dateKey, i) => {
      let total = 0;
      let count = 0;
      for (const s of students) {
        const hw = (s?.completedHomework || []).find((h) => h?.date === dateKey);
        const g = extractHwGrade(hw);
        if (g !== null) {
          total += g;
          count++;
        }
      }
      return {
        assignment: `HW ${i + 1}`,
        date: dateKey,
        classAvg: count ? Number((total / count).toFixed(1)) : null,
      };
    });
  }, [students, allAssignmentDates]);

  const selectedStudent = useMemo(
    () => students.find((s) => s.id === selectedStudentId),
    [students, selectedStudentId]
  );

  const studentTrendData = useMemo(() => {
    if (!selectedStudent) return [];
    return allAssignmentDates.map((dateKey, i) => {
      const hw = (selectedStudent?.completedHomework || []).find(
        (h) => h?.date === dateKey
      );
      const student = extractHwGrade(hw);
      const cls = classTrendData[i]?.classAvg ?? null;
      return {
        assignment: `HW ${i + 1}`,
        date: dateKey,
        student,
        class: cls,
      };
    });
  }, [selectedStudent, allAssignmentDates, classTrendData]);

  const studentVsClassData = useMemo(() => {
    if (!selectedStudent) return [];
    const sAvg = Number(studentAverage(selectedStudent).toFixed(1));
    return [
      { name: selectedStudent?.name || "Student", average: sAvg },
      { name: "Class Average", average: classAvgOfAverages },
    ];
  }, [selectedStudent, classAvgOfAverages]);

  // -------- STRUGGLES (Topic → Subtopic) --------
  const struggledTopicCounts = useMemo(() => {
    const counts = {};
    for (const s of students) {
      // count each topic/subtopic once per student even if many questions from same topic
      const seen = new Set();
      for (const qId of s?.struggles || []) {
        const q = questionIndex[qId];
        const key = q
          ? `${q.topic || "—"} → ${q.subtopic || "—"}`
          : "Unknown Topic";
        if (!seen.has(key)) {
          counts[key] = (counts[key] || 0) + 1;
          seen.add(key);
        }
      }
    }
    return Object.entries(counts)
      .map(([topic, count]) => ({ topic, count }))
      .sort((a, b) => b.count - a.count)
      .slice(0, 12);
  }, [students, questionIndex]);

  const heatmapColumns = useMemo(() => {
    const set = new Set();
    for (const s of students) {
      for (const qId of s?.struggles || []) {
        const q = questionIndex[qId];
        const key = q
          ? `${q.topic || "—"} → ${q.subtopic || "—"}`
          : "Unknown Topic";
        set.add(key);
      }
    }
    return Array.from(set);
  }, [students, questionIndex]);

  const heatmapMatrix = useMemo(() => {
    return students.map((s) => {
      const row = { student: s?.name || "—" };
      const struggled = new Set(
        (s?.struggles || [])
          .map((id) => questionIndex[id])
          .filter(Boolean)
          .map((q) => `${q.topic || "—"} → ${q.subtopic || "—"}`)
      );
      for (const col of heatmapColumns) {
        row[col] = struggled.has(col) ? 1 : 0;
      }
      return row;
    });
  }, [students, heatmapColumns, questionIndex]);

  // -------- RENDER --------
  if (loading) {
    return <div style={{ padding: 16 }}>Loading analytics…</div>;
  }

  if (!students.length && !studentsProp.length) {
    return (
      <div style={{ padding: 16 }}>
        No students found.
        {classId
          ? " Add data in Firestore under classes/{classId}/students."
          : " Provide a classId prop or pass a students array prop."}
      </div>
    );
  }

  return (
    <div className="teacher-analytics" style={{ padding: 16 }}>
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 8 }}>
        <h2 className="text-2xl font-bold">Teacher Analytics Dashboard</h2>
        <button
          onClick={() => setShowDebug((v) => !v)}
          style={{
            border: "1px solid #ddd",
            borderRadius: 10,
            padding: "6px 10px",
            background: showDebug ? "#eef2ff" : "#fff",
            cursor: "pointer",
          }}
          title="Toggle debug info"
        >
          {showDebug ? "Hide Debug" : "Show Debug"}
        </button>
      </div>

      {showDebug && (
        <div
          style={{
            background: "#fafafa",
            border: "1px dashed #e5e7eb",
            borderRadius: 12,
            padding: 12,
            marginTop: 8,
            marginBottom: 16,
            fontSize: 13,
          }}
        >
          <div><strong>Students:</strong> {students.length}</div>
          <div><strong>Questions:</strong> {questions.length}</div>
          <div><strong>Assignments (by date):</strong> {allAssignmentDates.length ? allAssignmentDates.join(", ") : "none"}</div>
          <div><strong>Class avg of averages:</strong> {classAvgOfAverages}%</div>
        </div>
      )}

      {/* KPIs */}
      <div
        style={{
          display: "grid",
          gap: 12,
          gridTemplateColumns: "repeat(auto-fit, minmax(180px, 1fr))",
          marginBottom: 16,
        }}
      >
        <Kpi title="At-Risk (Avg < 60)" value={students.filter((s) => studentAverage(s) < 60).length} bg="#fee2e2" />
        <Kpi title="Avg Across Class" value={`${classAvgOfAverages}%`} bg="#dbeafe" />
        <Kpi title="Assignments" value={allAssignmentDates.length} bg="#ecfeff" />
        <Kpi title="Topics w/ Struggles" value={heatmapColumns.length} bg="#e9d5ff" />
      </div>

      {/* Student selector */}
      <div style={{ display: "flex", gap: 8, alignItems: "center", marginBottom: 12 }}>
        <label htmlFor="studentSel"><strong>Student:</strong></label>
        <select
          id="studentSel"
          value={selectedStudentId}
          onChange={(e) => setSelectedStudentId(e.target.value)}
          style={{ padding: "6px 10px", borderRadius: 8, border: "1px solid #ccc" }}
        >
          <option value="">Whole class view</option>
          {students.map((s) => (
            <option key={s.id} value={s.id}>{s.name}</option>
          ))}
        </select>
      </div>

      {/* Class Average per Student */}
      <Card title="Class Average per Student">
        {classAveragesData.length ? (
          <ChartWrap>
            <ResponsiveContainer width="100%" height={320}>
              <BarChart data={classAveragesData}>
                <CartesianGrid strokeDasharray="3 3" />
                <XAxis dataKey="name" />
                <YAxis domain={[0, 100]} />
                <Tooltip />
                <Legend />
                <Bar dataKey="average" fill="#3b82f6" name="Average %" />
              </BarChart>
            </ResponsiveContainer>
          </ChartWrap>
        ) : (
          <Empty text="No graded homework yet." />
        )}
      </Card>

      {/* Class Trend */}
      <Card title="Class Trend (per Assignment)">
        {classTrendData.length ? (
          <ChartWrap>
            <ResponsiveContainer width="100%" height={320}>
              <LineChart data={classTrendData}>
                <CartesianGrid strokeDasharray="3 3" />
                <XAxis dataKey="assignment" />
                <YAxis domain={[0, 100]} />
                <Tooltip
                  formatter={(v, n) => [v, n === "classAvg" ? "Class Avg" : n]}
                  labelFormatter={(label, payload) =>
                    `${label} (${payload?.[0]?.payload?.date || ""})`
                  }
                />
                <Legend />
                <Line type="monotone" dataKey="classAvg" stroke="#10b981" name="Class Avg" />
              </LineChart>
            </ResponsiveContainer>
          </ChartWrap>
        ) : (
          <Empty text="No assignments yet." />
        )}
      </Card>

      {/* Selected Student Performance */}
      {selectedStudent && (
        <>
          <Card title={`Performance of ${selectedStudent.name} (vs Class)`}>
            {studentTrendData.length ? (
              <ChartWrap>
                <ResponsiveContainer width="100%" height={320}>
                  <LineChart data={studentTrendData}>
                    <CartesianGrid strokeDasharray="3 3" />
                    <XAxis dataKey="assignment" />
                    <YAxis domain={[0, 100]} />
                    <Tooltip
                      labelFormatter={(label, payload) =>
                        `${label} (${payload?.[0]?.payload?.date || ""})`
                      }
                    />
                    <Legend />
                    <Line type="monotone" dataKey="student" stroke="#2563eb" name="Student" />
                    <Line type="monotone" dataKey="class" stroke="#10b981" name="Class Avg" />
                  </LineChart>
                </ResponsiveContainer>
              </ChartWrap>
            ) : (
              <Empty text="No data for this student yet." />
            )}
          </Card>

          <Card title="Student vs Class Average">
            {studentVsClassData.length ? (
              <ChartWrap small>
                <ResponsiveContainer width="100%" height={260}>
                  <BarChart data={studentVsClassData}>
                    <CartesianGrid strokeDasharray="3 3" />
                    <XAxis dataKey="name" />
                    <YAxis domain={[0, 100]} />
                    <Tooltip />
                    <Legend />
                    <Bar dataKey="average" fill="#f59e0b" name="Average %" />
                  </BarChart>
                </ResponsiveContainer>
              </ChartWrap>
            ) : (
              <Empty text="No averages computed yet." />
            )}
          </Card>
        </>
      )}

      {/* Top Struggled Topics */}
      <Card title="Top Struggled Topics (Topic → Subtopic)">
        {struggledTopicCounts.length ? (
          <ChartWrap>
            <ResponsiveContainer width="100%" height={320}>
              <BarChart data={struggledTopicCounts}>
                <CartesianGrid strokeDasharray="3 3" />
                <XAxis dataKey="topic" />
                <YAxis allowDecimals={false} />
                <Tooltip />
                <Legend />
                <Bar dataKey="count" fill="#ef4444" name="# Students Struggling" />
              </BarChart>
            </ResponsiveContainer>
          </ChartWrap>
        ) : (
          <Empty text="No struggles recorded." />
        )}
      </Card>

      {/* Heatmap */}
      <Card title="Student Struggle Heatmap (Topic → Subtopic)">
        {heatmapColumns.length ? (
          <div style={{ overflowX: "auto" }}>
            <table
              style={{
                width: "100%",
                borderCollapse: "collapse",
                minWidth: Math.max(600, 160 + heatmapColumns.length * 150),
              }}
            >
              <thead>
                <tr style={{ background: "#f3f4f6" }}>
                  <th style={thCell}>Student</th>
                  {heatmapColumns.map((col) => (
                    <th key={col} style={thCell}>{col}</th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {heatmapMatrix.map((row, i) => (
                  <tr key={i}>
                    <td style={tdCellBold}>{row.student}</td>
                    {heatmapColumns.map((col) => (
                      <td
                        key={col}
                        style={{
                          ...tdCell,
                          background: row[col] ? "#fecaca" : "#dcfce7",
                          textAlign: "center",
                          fontWeight: 600,
                        }}
                      >
                        {row[col] ? "⚠" : "✓"}
                      </td>
                    ))}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : (
          <Empty text="No topics with struggles yet." />
        )}
      </Card>
    </div>
  );
}

/* ---------------- Small presentational bits ---------------- */

const Card = ({ title, children }) => (
  <div
    style={{
      background: "#fff",
      border: "1px solid #e5e7eb",
      borderRadius: 14,
      padding: 16,
      marginBottom: 16,
      boxShadow: "0 4px 12px rgba(0,0,0,0.04)",
    }}
  >
    <div style={{ fontWeight: 700, marginBottom: 8 }}>{title}</div>
    {children}
  </div>
);

const ChartWrap = ({ children, small = false }) => (
  <div
    style={{
      width: "100%",
      minHeight: small ? 220 : 300,
      // forcing a width so ResponsiveContainer doesn't get 0px wide
      display: "block",
    }}
  >
    {children}
  </div>
);

const Empty = ({ text }) => (
  <div
    style={{
      padding: "16px 12px",
      background: "#fafafa",
      border: "1px dashed #e5e7eb",
      borderRadius: 10,
      color: "#6b7280",
      fontSize: 14,
    }}
  >
    {text}
  </div>
);

const Kpi = ({ title, value, bg }) => (
  <div
    style={{
      background: bg,
      border: "1px solid #e5e7eb",
      borderRadius: 14,
      padding: "12px 14px",
      display: "flex",
      flexDirection: "column",
      gap: 6,
      minHeight: 76,
    }}
  >
    <div>{title}</div>
    <div style={{ fontSize: 24, fontWeight: 800 }}>{value}</div>
  </div>
);

const thCell = {
  padding: "8px 10px",
  border: "1px solid #e5e7eb",
  whiteSpace: "nowrap",
  fontWeight: 700,
  fontSize: 13,
  textAlign: "left",
};

const tdCell = {
  padding: "8px 10px",
  border: "1px solid #e5e7eb",
  fontSize: 13,
};

const tdCellBold = {
  ...tdCell,
  whiteSpace: "nowrap",
  fontWeight: 700,
};
