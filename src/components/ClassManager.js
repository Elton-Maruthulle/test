import React, { useState } from "react";
import { db, auth } from "../firebase";
import { collection, addDoc } from "firebase/firestore";
import "./styles/ClassManager.css";

export default function ClassManager({ setCurrentClassId, refreshClasses }) {
  const [className, setClassName] = useState("");

  const createClass = async () => {
    if (!className.trim()) return;

    try {
      const docRef = await addDoc(collection(db, "classes"), {
        name: className,
        ownerId: auth.currentUser.uid,
      });

      setClassName("");
      setCurrentClassId(docRef.id); // auto-switch to newly created class

      if (refreshClasses) refreshClasses();
    } catch (err) {
      console.error("Error creating class:", err);
    }
  };

  return (
    <div className="class-manager">
      <h2>Create New Class</h2>
      <input
        type="text"
        placeholder="Class Name"
        value={className}
        onChange={(e) => setClassName(e.target.value)}
      />
      <button onClick={createClass}>Create Class</button>
    </div>
  );
}
