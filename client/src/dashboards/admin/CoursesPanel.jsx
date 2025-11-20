import { useEffect, useState } from "react";
import api from "../api/http";

export default function CoursesPanel() {
  const [courses, setCourses] = useState([]);
  const [loading, setLoading] = useState(true);

  const [newCourse, setNewCourse] = useState({
    termCode: "",
    section: "",
    name: ""
  });

  const [selectedCourse, setSelectedCourse] = useState(null);
  const [members, setMembers] = useState([]);
  const [loadingMembers, setLoadingMembers] = useState(false);

  const [uploadFile, setUploadFile] = useState(null);

  // ---------------- Load courses ----------------
  async function loadCourses() {
    setLoading(true);
    try {
      const res = await api.get("/courses");
      setCourses(res.data.data || res.data);
    } catch (err) {
      console.error("Error loading courses:", err);
    }
    setLoading(false);
  }

  useEffect(() => {
    loadCourses();
  }, []);

  // ---------------- Create course ----------------
  async function createCourse(e) {
    e.preventDefault();
    try {
      const res = await api.post("/courses", newCourse);
      alert("Course created.");
      setNewCourse({ termCode: "", section: "", name: "" });
      loadCourses();
    } catch (err) {
      alert("Error creating course: " + (err.response?.data?.error || err.message));
    }
  }

  // ---------------- Delete course ----------------
  async function deleteCourse(c) {
    if (!window.confirm("Delete this course?")) return;
    try {
      await api.delete(`/courses/${c.courseID}`);
      alert("Deleted.");
      loadCourses();
    } catch (err) {
      alert("Error: " + (err.response?.data?.error || err.message));
    }
  }

  // ---------------- Select course ----------------
  async function selectCourse(c) {
    setSelectedCourse(c);
    await loadMembers(c);
  }

  // ---------------- Load course members ----------------
  async function loadMembers(course) {
    setLoadingMembers(true);
    try {
      const res = await api.get(`/courses/${course.courseID}`);
      setMembers(res.data.data.members || []);
    } catch (err) {
      console.error("Error loading members:", err);
    }
    setLoadingMembers(false);
  }

  // ---------------- Remove member ----------------
  async function removeMember(memberID) {
    if (!selectedCourse) return;
    if (!window.confirm("Remove member from course?")) return;

    try {
      await api.delete(`/courses/${selectedCourse.courseID}/members/${memberID}`);
      await loadMembers(selectedCourse);
    } catch (err) {
      alert("Error removing member: " + (err.response?.data?.error || err.message));
    }
  }

  // ---------------- CSV Upload ----------------
  async function uploadCsv(e) {
    e.preventDefault();
    if (!uploadFile || !selectedCourse) {
      alert("Select a course and choose a CSV file.");
      return;
    }

    const formData = new FormData();
    formData.append("file", uploadFile);

    try {
      const res = await api.post(
        `/courses/${selectedCourse.courseID}/upload`,
        formData,
        {
          headers: { "Content-Type": "multipart/form-data" }
        }
      );
      alert("CSV uploaded. Added: " + res.data.data.added);
      await loadMembers(selectedCourse);
    } catch (err) {
      alert("Upload failed: " + (err.response?.data?.error || err.message));
    }
  }

  // ---------------- RENDER ----------------

  return (
    <div style={{ padding: "20px" }}>
      <h2>Courses</h2>

      {/* Create course */}
      <h3>Create Course</h3>
      <form onSubmit={createCourse} style={{ display: "flex", gap: "8px" }}>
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
          value={newCourse.name}
          onChange={(e) =>
            setNewCourse({ ...newCourse, name: e.target.value })
          }
          required
        />
        <button>Create</button>
      </form>

      {/* Existing courses list */}
      <h3 style={{ marginTop: "20px" }}>Existing Courses</h3>

      {loading ? (
        <p>Loading…</p>
      ) : (
        <table border="1" cellPadding="4" style={{ width: "100%" }}>
          <thead>
            <tr>
              <th>CourseID</th>
              <th>Name</th>
              <th>Members</th>
              <th></th>
            </tr>
          </thead>
          <tbody>
            {courses.map((c) => (
              <tr key={c.courseID}>
                <td>{c.courseID}</td>
                <td>{c.name}</td>
                <td>{c.members.length}</td>
                <td>
                  <button onClick={() => selectCourse(c)}>Edit</button>{" "}
                  <button onClick={() => deleteCourse(c)}>Delete</button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      )}

      {/* COURSE DETAILS + CSV UPLOAD */}
      {selectedCourse && (
        <div style={{ marginTop: "25px" }}>
          <h3>Editing: {selectedCourse.courseID}</h3>

          <h4>Upload CSV</h4>
          <form onSubmit={uploadCsv}>
            <input
              type="file"
              accept=".csv"
              onChange={(e) => setUploadFile(e.target.files[0])}
            />
            <button style={{ marginLeft: "10px" }}>Upload</button>
          </form>

          <h4 style={{ marginTop: "20px" }}>Members</h4>

          {loadingMembers ? (
            <p>Loading…</p>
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
