import { useState } from "react";
import api from "../../api/http";
import MemberManager from "./MemberManager";

// ==================================================================
// COURSES PANEL
// ==================================================================
// A sub-component for the Admin Dashboard to manage the list of courses.
// Allows creating new courses and deleting existing ones.
// It receives the course list and refresh callback from the parent to ensure synchronization.
export default function CoursesPanel({ courses = [], onRefresh }) {
  const [newCourse, setNewCourse] = useState({
    termCode: "",
    section: "",
    courseName: "",
  });

  const [selectedCourse, setSelectedCourse] = useState(null);

  // ---------------- Create course ----------------
  async function handleCreateCourse(e) {
    e.preventDefault();
    const { termCode, section, courseName } = newCourse;

    try {
      await api.post("/courses", {
        termCode: Number(termCode),
        section: Number(section),
        courseName,
      });
      alert("Course created.");
      setNewCourse({ termCode: "", section: "", courseName: "" });
      if (onRefresh) await onRefresh();
    } catch (err) {
      alert(
        "Error creating course: " +
        (err.response?.data?.error || err.message)
      );
    }
  }

  // ---------------- Delete course ----------------
  async function handleDeleteCourse(c) {
    if (!window.confirm("Delete this course?")) return;
    try {
      await api.delete(`/courses/${c.termCode}/${c.section}`);
      alert("Course deleted.");
      if (
        selectedCourse &&
        selectedCourse.termCode === c.termCode &&
        selectedCourse.section === c.section
      ) {
        setSelectedCourse(null);
      }
      if (onRefresh) await onRefresh();
    } catch (err) {
      alert(
        "Error deleting course: " +
        (err.response?.data?.error || err.message)
      );
    }
  }

  // ---------------- Select course for members ----------------
  function handleSelectCourse(c) {
    setSelectedCourse(c);
  }

  // ===================================================================
  //  RENDER – Admin view: courses table + per-course MemberManager
  // ===================================================================
  return (
    <div style={{ padding: "20px" }}>
      <h2>Courses</h2>

      {/* Create course form – Lab3-style simple layout */}
      <h3>Create Course</h3>
      <form
        onSubmit={handleCreateCourse}
        style={{ display: "flex", gap: "6px", marginBottom: "10px" }}
      >
        <input
          type="number"
          placeholder="Term Code (e.g., 202530)"
          value={newCourse.termCode}
          onChange={(e) =>
            setNewCourse({ ...newCourse, termCode: e.target.value })
          }
          required
        />
        <input
          type="number"
          placeholder="Section"
          value={newCourse.section}
          onChange={(e) =>
            setNewCourse({ ...newCourse, section: e.target.value })
          }
          required
        />
        <input
          type="text"
          placeholder="Course Name"
          value={newCourse.courseName}
          onChange={(e) =>
            setNewCourse({ ...newCourse, courseName: e.target.value })
          }
          required
        />
        <button type="submit">Create</button>
      </form>

      {/* List of courses */}
      <h3>Existing Courses</h3>
      {courses.length === 0 ? (
        <p>No courses defined.</p>
      ) : (
        <table border="1" cellPadding="6" style={{ width: "100%" }}>
          <thead>
            <tr>
              <th>Term</th>
              <th>Section</th>
              <th>Name</th>
              <th></th>
            </tr>
          </thead>
          <tbody>
            {courses.map((c) => (
              <tr
                key={`${c.termCode}-${c.section}`}
                style={{
                  backgroundColor:
                    selectedCourse &&
                      selectedCourse.termCode === c.termCode &&
                      selectedCourse.section === c.section
                      ? "#eef"
                      : "white",
                }}
              >
                <td>{c.termCode}</td>
                <td>{c.section}</td>
                <td>{c.courseName}</td>
                <td>
                  <button onClick={() => handleSelectCourse(c)}>
                    Manage Students
                  </button>{" "}
                  <button onClick={() => handleDeleteCourse(c)}>Delete</button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      )}

      {/* Per-course member management */}
      {selectedCourse && (
        <div style={{ marginTop: "20px" }}>
          <h3>
            Students / TAs in{" "}
            {selectedCourse.termCode}-{selectedCourse.section} (
            {selectedCourse.courseName})
          </h3>
          <MemberManager course={selectedCourse} />
        </div>
      )}
    </div>
  );
}