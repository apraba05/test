import { useEffect, useState } from "react";
import api from "../../api/http";

export default function CoursesPanel() {
  const [courses, setCourses] = useState([]);
  const [loading, setLoading] = useState(true);

  const [newCourse, setNewCourse] = useState({
    termCode: "",
    section: "",
    courseName: ""
  });

  const [selectedCourse, setSelectedCourse] = useState(null);
  const [members, setMembers] = useState([]);
  const [loadingMembers, setLoadingMembers] = useState(false);
  const [csvText, setCsvText] = useState("");

  // ---------- Load all courses ----------
  async function loadCourses() {
    setLoading(true);
    try {
      const res = await api.get("/courses");
      // backend uses ok(res, courses) => { ok:true, data:[...courses] }
      setCourses(res.data.data || []);
    } catch (err) {
      console.error("Error loading courses:", err);
      setCourses([]);
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    loadCourses();
  }, []);

  // ---------- Create course ----------
  async function createCourse(e) {
    e.preventDefault();
    const { termCode, section, courseName } = newCourse;
    try {
      await api.post("/courses", {
        termCode: Number(termCode),
        section: Number(section),
        courseName
      });
      alert("Course created.");
      setNewCourse({ termCode: "", section: "", courseName: "" });
      await loadCourses();
    } catch (err) {
      alert("Error creating course: " + (err.response?.data?.error || err.message));
    }
  }

  // ---------- Delete course ----------
  async function deleteCourse(c) {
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
        setMembers([]);
      }
      await loadCourses();
    } catch (err) {
      alert("Error deleting course: " + (err.response?.data?.error || err.message));
    }
  }

  // ---------- Select course ----------
  async function selectCourse(c) {
    setSelectedCourse(c);
    await loadMembers(c);
  }

  // ---------- Load members for a course ----------
  async function loadMembers(course) {
    setLoadingMembers(true);
    try {
      const res = await api.get(
        `/courses/${course.termCode}/${course.section}`
      );
      // backend returns ok(res, filteredMembers)
      setMembers(res.data.data || []);
    } catch (err) {
      console.error("Error loading members:", err);
      setMembers([]);
    } finally {
      setLoadingMembers(false);
    }
  }

  // ---------- Remove single member from course ----------
  async function removeMember(memberID) {
    if (!selectedCourse) return;
    if (!window.confirm("Remove this member from the course?")) return;

    try {
      await api.delete(
        `/courses/${selectedCourse.termCode}/${selectedCourse.section}/members`,
        {
          data: { memberIDs: [memberID] },
        }
      );
      await loadMembers(selectedCourse);
    } catch (err) {
      alert("Error removing member: " + (err.response?.data?.error || err.message));
    }
  }

  // ---------- Upload CSV (text area) ----------
  async function uploadCsv(e) {
    e.preventDefault();
    if (!selectedCourse) {
      alert("Select a course first.");
      return;
    }
    if (!csvText.trim()) {
      alert("Paste some CSV text first.");
      return;
    }

    try {
      const res = await api.post(
        `/courses/${selectedCourse.termCode}/${selectedCourse.section}/upload`,
        { csv: csvText }
      );
      alert(`CSV imported. Rows processed: ${res.data.data.imported}`);
      setCsvText("");
      await loadMembers(selectedCourse);
    } catch (err) {
      alert("CSV upload failed: " + (err.response?.data?.error || err.message));
    }
  }

  // ---------- Render ----------
  return (
    <div style={{ padding: "20px" }}>
      <h2>Courses</h2>

      {/* Create course */}
      <h3>Create Course</h3>
      <form
        onSubmit={createCourse}
        style={{ display: "flex", gap: "6px", marginBottom: "10px" }}
      >
        <input
          type="number"
          placeholder="TermCode"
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
        <button>Create</button>
      </form>

      {/* Existing courses */}
      <h3>Existing Courses</h3>
      {loading ? (
        <p>Loading…</p>
      ) : courses.length === 0 ? (
        <p>No courses defined yet.</p>
      ) : (
        <table border="1" cellPadding="4" style={{ width: "100%" }}>
          <thead>
            <tr>
              <th>Term</th>
              <th>Section</th>
              <th>Name</th>
              <th>Members</th>
              <th></th>
            </tr>
          </thead>
          <tbody>
            {courses.map((c) => (
              <tr key={`${c.termCode}-${c.section}`}>
                <td>{c.termCode}</td>
                <td>{c.section}</td>
                <td>{c.courseName}</td>
                <td>{c.membersCount ?? "-"}</td>
                <td>
                  <button onClick={() => selectCourse(c)}>Edit</button>{" "}
                  <button onClick={() => deleteCourse(c)}>Delete</button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      )}

      {/* Course details & CSV */}
      {selectedCourse && (
        <div style={{ marginTop: "20px" }}>
          <h3>
            Editing Course: {selectedCourse.termCode}-{selectedCourse.section} (
            {selectedCourse.courseName})
          </h3>

          {/* CSV upload */}
          <h4>Upload Members via CSV</h4>
          <p style={{ fontSize: "12px", marginBottom: "4px" }}>
            Expected header: <code>memberID,firstName,lastName,role</code>
          </p>
          <form onSubmit={uploadCsv}>
            <textarea
              rows={6}
              style={{ width: "100%", marginBottom: "8px" }}
              placeholder={`memberID,firstName,lastName,role
251341572,Ashan,Prapaharan,student
251341573,Other,Class,student`}
              value={csvText}
              onChange={(e) => setCsvText(e.target.value)}
            />
            <button>Upload CSV</button>
          </form>

          {/* Members table */}
          <h4 style={{ marginTop: "16px" }}>Members in this Course</h4>
          {loadingMembers ? (
            <p>Loading…</p>
          ) : members.length === 0 ? (
            <p>No members currently in this course.</p>
          ) : (
            <table border="1" cellPadding="4" style={{ width: "100%" }}>
              <thead>
                <tr>
                  <th>MemberID</th>
                  <th>Name</th>
                  <th>Role</th>
                  <th></th>
                </tr>
              </thead>
              <tbody>
                {members.map((m) => (
                  <tr key={m.memberID}>
                    <td>{m.memberID}</td>
                    <td>
                      {m.firstName} {m.lastName}
                    </td>
                    <td>{m.role}</td>
                    <td>
                      <button onClick={() => removeMember(m.memberID)}>
                        Remove
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </div>
      )}
    </div>
  );
}