// client/src/ta/CourseManager.jsx
import { useEffect, useState } from "react";
import api from "../../api/http.js";

// ==================================================================
// COURSE MANAGER
// ==================================================================
// A shared component used by both TAs and Admins to manage course details.
// Handles:
// - Creating/Editing/Deleting courses
// - Adding students (single or bulk)
// - Importing students via CSV
export default function CourseManager({
  user,
  activeCourse,
  taCourses,
  reloadCourses,
  setActiveCourse,
}) {
  const [courses, setCourses] = useState([]);
  const [loading, setLoading] = useState(true);

  const [courseForm, setCourseForm] = useState({
    termCode: "",
    section: "",
    courseName: "",
  });

  const [editForm, setEditForm] = useState({
    newTermCode: "",
    newSection: "",
    courseName: "",
  });

  const [csvText, setCsvText] = useState("");
  const [bulkMembers, setBulkMembers] = useState("");
  const [refreshKey, setRefreshKey] = useState(0); // to trigger list reload

  const sectionStyle = {
    border: "1px solid #ccc",
    borderRadius: "6px",
    padding: "15px",
    margin: "10px 0",
    backgroundColor: "#fafafa",
  };

  const buttonStyle = {
    backgroundColor: "#1a73e8",
    color: "white",
    border: "1px solid #1a73e8",
    padding: "6px 10px",
    borderRadius: "4px",
    cursor: "pointer",
    fontSize: "14px",
  };

  const smallButtonStyle = {
    ...buttonStyle,
    padding: "4px 8px",
    fontSize: "12px",
    marginRight: "4px",
  };

  async function loadAllCourses() {
    setLoading(true);
    try {
      const res = await api.get("/courses");
      const rows = res.data?.data ?? res.data ?? [];
      setCourses(Array.isArray(rows) ? rows : []);
    } catch (err) {
      console.error("Error loading courses:", err);
      setCourses([]);
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    loadAllCourses();
  }, []);

  // keep edit form in sync with active course
  useEffect(() => {
    if (activeCourse) {
      setEditForm({
        newTermCode: String(activeCourse.termCode),
        newSection: String(activeCourse.section),
        courseName: activeCourse.courseName || "",
      });
    } else {
      setEditForm({
        newTermCode: "",
        newSection: "",
        courseName: "",
      });
    }
  }, [activeCourse]);

  // -------------------------------------------------------
  // CREATE COURSE
  // -------------------------------------------------------
  async function handleCreateCourse(e) {
    e.preventDefault();
    const { termCode, section, courseName } = courseForm;

    if (!termCode || !section || !courseName) {
      alert("Fill in termCode, section, and courseName.");
      return;
    }

    const body = {
      termCode: Number(termCode),
      section: Number(section),
      courseName,
    };

    try {
      await api.post("/courses", body);
      alert("Course created.");
      setCourseForm({ termCode: "", section: "", courseName: "" });
      await loadAllCourses();
      if (reloadCourses) await reloadCourses();
    } catch (err) {
      console.error("Error creating course:", err);
      alert(
        "Error creating course: " +
        (err.response?.data?.error || err.message)
      );
    }
  }

  // -------------------------------------------------------
  // EDIT COURSE (PATCH)
  // -------------------------------------------------------
  async function handleUpdateCourse(e) {
    e.preventDefault();
    if (!activeCourse) {
      alert("Select an active course above first.");
      return;
    }

    const payload = {};
    const trimmedName = editForm.courseName.trim();

    if (trimmedName && trimmedName !== activeCourse.courseName) {
      payload.courseName = trimmedName;
    }

    const newTerm = Number(editForm.newTermCode);
    const newSection = Number(editForm.newSection);

    if (
      editForm.newTermCode &&
      newTerm !== Number(activeCourse.termCode)
    ) {
      payload.newTermCode = newTerm;
    }
    if (
      editForm.newSection &&
      newSection !== Number(activeCourse.section)
    ) {
      payload.newSection = newSection;
    }

    if (Object.keys(payload).length === 0) {
      alert("No changes to save.");
      return;
    }

    try {
      const res = await api.patch(
        `/courses/${activeCourse.termCode}/${activeCourse.section}`,
        payload
      );
      const updated = res.data?.data ?? res.data;

      alert("Course updated.");

      await loadAllCourses();
      if (reloadCourses) await reloadCourses();

      if (updated && updated.termCode && updated.section) {
        setActiveCourse(updated);
      }
    } catch (err) {
      console.error("Error updating course:", err);
      alert(
        "Error updating course: " +
        (err.response?.data?.error || err.message)
      );
    }
  }

  // -------------------------------------------------------
  // DELETE COURSE (only if no signup sheets per backend)
  // -------------------------------------------------------
  async function handleDeleteCourse(course) {
    if (
      !window.confirm(
        `Delete course ${course.termCode}/${course.section}? This will fail if the course has signup sheets.`
      )
    )
      return;

    try {
      await api.delete(`/courses/${course.termCode}/${course.section}`);
      alert("Course deleted (if it had no signup sheets).");
      await loadAllCourses();
      if (reloadCourses) await reloadCourses();
    } catch (err) {
      console.error("Error deleting course:", err);
      alert(
        "Error deleting course: " +
        (err.response?.data?.error || err.message)
      );
    }
  }

  // -------------------------------------------------------
  // CSV IMPORT (students only, TA-safe)
  // -------------------------------------------------------
  // -------------------------------------------------------
  // CSV IMPORT (students only, TA-safe)
  // -------------------------------------------------------
  async function handleCsvUpload(e) {
    e.preventDefault();
    if (!activeCourse) {
      alert("Select an active course (top of TA dashboard) first.");
      return;
    }

    const fileInput = document.getElementById("csvFileInput");
    const file = fileInput?.files?.[0];

    if (!file) {
      alert("Please select a CSV file.");
      return;
    }

    const reader = new FileReader();
    reader.onload = async (evt) => {
      const text = evt.target.result;
      try {
        const url = `/courses/${activeCourse.termCode}/${activeCourse.section}/upload`;
        const res = await api.post(url, { csv: text });
        const imported = res.data?.data?.imported ?? res.data?.imported;
        alert(`Imported ${imported ?? 0} new students from CSV.`);
        fileInput.value = ""; // reset
      } catch (err) {
        console.error("Error uploading CSV:", err);
        alert(
          "Error uploading CSV: " +
          (err.response?.data?.error || err.message)
        );
      }
    };
    reader.readAsText(file);
  }

  // -------------------------------------------------------
  // MANUAL BULK ADD MEMBERS AS STUDENTS
  // -------------------------------------------------------
  async function handleBulkAddMembers(e) {
    e.preventDefault();
    if (!activeCourse) {
      alert("Select an active course first.");
      return;
    }

    if (!bulkMembers.trim()) {
      alert("Paste member rows first.");
      return;
    }

    const rows = bulkMembers
      .split(/\r?\n/)
      .map((l) => l.trim())
      .filter(Boolean);

    const members = rows.map((line) => {
      const [id, first, last] = line.split(",").map((c) => c.trim());
      return {
        memberID: id,
        firstName: first || "Unknown",
        lastName: last || "Unknown",
      };
    });

    try {
      const url = `/courses/${activeCourse.termCode}/${activeCourse.section}/members`;
      const res = await api.post(url, { members });
      const added = res.data?.data?.added ?? res.data?.added;
      alert(`Added ${added ?? 0} students. Some may have been ignored.`);
      setBulkMembers("");
    } catch (err) {
      console.error("Error bulk-adding members:", err);
      alert(
        "Error bulk adding members: " +
        (err.response?.data?.error || err.message)
      );
    }
  }

  return (
    <div>
      <h2>Course Management (TA/Admin Tools)</h2>

      {/* CREATE COURSE */}
      <section style={sectionStyle}>
        <h3>Create New Course</h3>
        <form
          onSubmit={handleCreateCourse}
          style={{ display: "flex", gap: 8, flexWrap: "wrap" }}
        >
          <input
            type="number"
            placeholder="Term Code"
            value={courseForm.termCode}
            onChange={(e) =>
              setCourseForm({ ...courseForm, termCode: e.target.value })
            }
          />
          <input
            type="number"
            placeholder="Section"
            value={courseForm.section}
            onChange={(e) =>
              setCourseForm({ ...courseForm, section: e.target.value })
            }
          />
          <input
            type="text"
            placeholder="Course Name"
            value={courseForm.courseName}
            onChange={(e) =>
              setCourseForm({ ...courseForm, courseName: e.target.value })
            }
          />
          <button type="submit" style={buttonStyle}>
            Create
          </button>
        </form>
      </section>

      {/* EDIT COURSE */}
      <section style={sectionStyle}>
        <h3>Edit Active Course</h3>
        {activeCourse ? (
          <>
            <p style={{ fontSize: "13px" }}>
              Backend rules: If this course has signup sheets, only the{" "}
              <b>course name</b> can be changed. If it has no signup sheets, you
              may also change term code and section, but they must remain unique.
            </p>
            <form
              onSubmit={handleUpdateCourse}
              style={{
                display: "flex",
                flexWrap: "wrap",
                gap: 8,
                alignItems: "center",
              }}
            >
              <input
                type="number"
                placeholder="New Term Code"
                value={editForm.newTermCode}
                onChange={(e) =>
                  setEditForm({
                    ...editForm,
                    newTermCode: e.target.value,
                  })
                }
              />
              <input
                type="number"
                placeholder="New Section"
                value={editForm.newSection}
                onChange={(e) =>
                  setEditForm({
                    ...editForm,
                    newSection: e.target.value,
                  })
                }
              />
              <input
                type="text"
                placeholder="Course Name"
                value={editForm.courseName}
                onChange={(e) =>
                  setEditForm({
                    ...editForm,
                    courseName: e.target.value,
                  })
                }
              />
              <button type="submit" style={buttonStyle}>
                Save Changes
              </button>
            </form>
          </>
        ) : (
          <p>Select an active course at the top of the TA dashboard.</p>
        )}
      </section>

      {/* COURSE LIST + DELETE (for visibility) */}
      <section style={sectionStyle}>
        <h3>All Courses</h3>
        {loading ? (
          <p>Loading courses…</p>
        ) : courses.length === 0 ? (
          <p>No courses defined yet.</p>
        ) : (
          <table
            border="1"
            cellPadding="4"
            style={{ width: "100%", fontSize: "13px" }}
          >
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
                <tr key={`${c.termCode}-${c.section}`}>
                  <td>{c.termCode}</td>
                  <td>{c.section}</td>
                  <td>{c.courseName}</td>
                  <td>
                    <button
                      style={smallButtonStyle}
                      type="button"
                      onClick={() => setActiveCourse(c)}
                    >
                      Make Active
                    </button>
                    <button
                      style={{
                        ...smallButtonStyle,
                        backgroundColor: "#c62828",
                        borderColor: "#c62828",
                      }}
                      type="button"
                      onClick={() => handleDeleteCourse(c)}
                    >
                      Delete
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </section>

      {/* ADD SINGLE STUDENT */}
      <section style={sectionStyle}>
        <h3>Add Student</h3>
        <form
          onSubmit={async (e) => {
            e.preventDefault();
            const form = e.target;
            const body = {
              username: form.username.value,
              password: form.password.value,
              firstName: form.firstName.value,
              lastName: form.lastName.value,
              memberID: form.memberID.value,
              role: "student",
              termCode: activeCourse.termCode,
              section: activeCourse.section,
            };
            try {
              await api.post("/members", body);
              alert("Student added.");
              form.reset();
              setRefreshKey(k => k + 1);
            } catch (err) {
              alert("Error: " + (err.response?.data?.error || err.message));
            }
          }}
          style={{ display: "flex", gap: 8, flexWrap: "wrap" }}
        >
          <input name="memberID" placeholder="Member ID" required />
          <input name="username" placeholder="Username" required />
          <input name="password" placeholder="Password" required />
          <input name="firstName" placeholder="First Name" required />
          <input name="lastName" placeholder="Last Name" required />
          <button type="submit" style={buttonStyle}>Add Student</button>
        </form>
      </section>

      {/* STUDENT LIST */}
      <section style={sectionStyle}>
        <h3>Student List</h3>
        {!activeCourse ? (
          <p>Select an active course to view students.</p>
        ) : (
          <StudentList
            termCode={activeCourse.termCode}
            section={activeCourse.section}
            refreshKey={refreshKey}
          />
        )}
      </section>

      {/* CSV IMPORT */}
      <section style={sectionStyle}>
        <h3>Import Students from CSV</h3>
        <p style={{ fontSize: "12px" }}>
          CSV must include a header row with at least{" "}
          <code>memberID</code> or <code>username</code>. Example: <code>username,password,firstName,lastName</code>
        </p>
        <form onSubmit={handleCsvUpload}>
          <input
            id="csvFileInput"
            type="file"
            accept=".csv"
            style={{ marginBottom: 8, display: "block" }}
          />
          <button type="submit" style={buttonStyle}>
            Upload CSV to Active Course
          </button>
        </form>
      </section>

      {/* BULK ADD MEMBERS */}
      <section style={sectionStyle}>
        <h3>Quick Bulk Add Students (one per line)</h3>
        <p style={{ fontSize: "12px" }}>
          Format: <code>memberID,firstName,lastName</code> on each line.
        </p>
        <form onSubmit={handleBulkAddMembers}>
          <textarea
            rows={4}
            style={{ width: "100%", marginBottom: 8 }}
            placeholder="123456789,Jane,Doe&#10;987654321,John,Smith"
            value={bulkMembers}
            onChange={(e) => setBulkMembers(e.target.value)}
          />
          <button type="submit" style={buttonStyle}>
            Add to Active Course
          </button>
        </form>
      </section>
    </div>
  );
}

function StudentList({ termCode, section, refreshKey }) {
  const [members, setMembers] = useState([]);
  const [loading, setLoading] = useState(true);

  async function load() {
    setLoading(true);
    try {
      const res = await api.get(`/courses/${termCode}/${section}`);
      setMembers(res.data?.data || []);
    } catch (err) {
      console.error(err);
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    load();
  }, [termCode, section, refreshKey]);

  async function handleDelete(memberID) {
    if (!confirm("Remove this student from the course?")) return;
    try {
      // We use the bulk delete endpoint for a single user for convenience, 
      // or we could implement a specific DELETE /courses/:t/:s/members/:id
      // But wait, the requirement says "delete list of students". 
      // Let's use the existing bulk delete endpoint but just pass one ID if possible?
      // Actually, the server has `app.post('/api/courses/:termCode/:section/members/delete')` 
      // which expects `{ members: [id1, id2] }`.
      await api.post(`/courses/${termCode}/${section}/members/delete`, {
        memberIDs: [memberID]
      });
      load();
    } catch (err) {
      alert("Error: " + (err.response?.data?.error || err.message));
    }
  }

  if (loading) return <p>Loading students...</p>;
  if (members.length === 0) return <p>No students in this course.</p>;

  return (
    <table border="1" cellPadding="4" style={{ width: "100%", fontSize: "13px" }}>
      <thead>
        <tr>
          <th>ID</th>
          <th>Name</th>
          <th>Username</th>
          <th>Action</th>
        </tr>
      </thead>
      <tbody>
        {members.filter(m => m.role === 'student').map(m => (
          <tr key={m.memberID}>
            <td>{m.memberID}</td>
            <td>{m.firstName} {m.lastName}</td>
            <td>{m.username}</td>
            <td>
              <button
                onClick={() => handleDelete(m.memberID)}
                style={{ backgroundColor: "#c62828", color: "white", border: "none", borderRadius: "4px", cursor: "pointer" }}
              >
                Delete
              </button>
            </td>
          </tr>
        ))}
      </tbody>
    </table>
  );
}
