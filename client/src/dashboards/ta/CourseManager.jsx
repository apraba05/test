import { useState } from "react";
import api from "../../api/http";

export default function CourseManager() {
  // ─────────────────────────────────────────────
  // STATE
  // ─────────────────────────────────────────────
  const [courseForm, setCourseForm] = useState({
    termCode: "",
    courseName: "",
    section: "",
  });

  const [courses, setCourses] = useState([]);
  const [listLoading, setListLoading] = useState(false);

  const [csvUpload, setCsvUpload] = useState({
    termCode: "",
    section: "",
    csv: "",
  });

  const [addMember, setAddMember] = useState({
    username: "",
    password: "",
    firstName: "",
    lastName: "",
    role: "",
    termCode: "",
    section: "",
  });

  const [members, setMembers] = useState([]);
  const [memberQuery, setMemberQuery] = useState({ termCode: "", section: "" });

  // ─────────────────────────────────────────────
  // BASIC STYLES (Lab 3 vibe)
  // ─────────────────────────────────────────────
  const sectionStyle = {
    background: "whitesmoke",
    padding: "16px",
    border: "1px solid #ccc",
    borderRadius: "6px",
    marginBottom: "20px",
  };

  const inputStyle = {
    padding: "8px",
    border: "1px solid #aaa",
    borderRadius: "4px",
    margin: "6px 0",
    width: "100%",
  };

  const buttonStyle = {
    padding: "8px",
    background: "#007bff",
    border: "none",
    borderRadius: "4px",
    color: "white",
    cursor: "pointer",
    marginTop: "6px",
  };

  // ─────────────────────────────────────────────
  // CREATE COURSE
  // ─────────────────────────────────────────────
  async function handleCreateCourse(e) {
    e.preventDefault();
    try {
      await api.post("/courses", courseForm);
      alert("Course created!");
      setCourseForm({ termCode: "", courseName: "", section: "" });
    } catch (err) {
      alert(err.response?.data?.error || "Error creating course");
    }
  }

  // ─────────────────────────────────────────────
  // LIST COURSES
  // ─────────────────────────────────────────────
  async function loadCourses() {
    try {
      setListLoading(true);
      const res = await api.get("/courses");
      setCourses(res.data?.data || []);
    } catch (err) {
      alert("Failed to load courses");
    } finally {
      setListLoading(false);
    }
  }

  // ─────────────────────────────────────────────
  // DELETE COURSE
  // ─────────────────────────────────────────────
  async function deleteCourse(course) {
    if (!window.confirm("Delete this course?")) return;
    try {
      await api.delete(`/courses/${course.termCode}/${course.section}`);
      loadCourses();
    } catch (err) {
      alert("Delete failed");
    }
  }

  // ─────────────────────────────────────────────
  // ADD MEMBER
  // ─────────────────────────────────────────────
  async function handleAddMember(e) {
    e.preventDefault();
    try {
      await api.post("/members", addMember);
      alert("Member added!");
      setAddMember({
        username: "",
        password: "",
        firstName: "",
        lastName: "",
        role: "",
        termCode: "",
        section: "",
      });
    } catch (err) {
      alert(err.response?.data?.error || "Failed to add member");
    }
  }

  // ─────────────────────────────────────────────
  // LIST MEMBERS IN A COURSE
  // ─────────────────────────────────────────────
  async function handleListMembers() {
    const { termCode, section } = memberQuery;
    try {
      const res = await api.get(`/courses/${termCode}/${section}`);
      setMembers(res.data?.data || []);
    } catch {
      alert("Failed to load members");
    }
  }

  // ─────────────────────────────────────────────
  // DELETE MEMBER
  // ─────────────────────────────────────────────
  async function deleteMember(id) {
    if (!window.confirm("Delete this member?")) return;
    try {
      await api.delete(`/members/${id}`);
      handleListMembers();
    } catch {
      alert("Failed to delete member");
    }
  }

  // ─────────────────────────────────────────────
  // CSV UPLOAD
  // ─────────────────────────────────────────────
  async function handleCsvUpload(e) {
    e.preventDefault();
    try {
      const { termCode, section, csv } = csvUpload;
      await api.post(`/courses/${termCode}/${section}/upload`, { csv });
      alert("CSV uploaded!");
    } catch (err) {
      alert(err.response?.data?.error || "CSV upload failed");
    }
  }

  // ─────────────────────────────────────────────
  // RENDER UI
  // ─────────────────────────────────────────────
  return (
    <div style={{ padding: "20px" }}>
      <h1>Course Manager</h1>

      {/* CREATE COURSE */}
      <section style={sectionStyle}>
        <h2>Create Course</h2>
        <form onSubmit={handleCreateCourse}>
          <input
            style={inputStyle}
            type="number"
            placeholder="Term Code"
            value={courseForm.termCode}
            onChange={(e) =>
              setCourseForm({ ...courseForm, termCode: e.target.value })
            }
          />
          <input
            style={inputStyle}
            type="text"
            placeholder="Course Name"
            value={courseForm.courseName}
            onChange={(e) =>
              setCourseForm({ ...courseForm, courseName: e.target.value })
            }
          />
          <input
            style={inputStyle}
            type="number"
            placeholder="Section"
            value={courseForm.section}
            onChange={(e) =>
              setCourseForm({ ...courseForm, section: e.target.value })
            }
          />
          <button style={buttonStyle} type="submit">
            Create Course
          </button>
        </form>
      </section>

      {/* LIST COURSES */}
      <section style={sectionStyle}>
        <h2>All Courses</h2>
        <button style={buttonStyle} onClick={loadCourses}>
          Load Courses
        </button>

        {listLoading ? (
          <p>Loading…</p>
        ) : (
          <table border="1" cellPadding="6" style={{ width: "100%", marginTop: "10px" }}>
            <thead>
              <tr>
                <th>Term</th>
                <th>Section</th>
                <th>Name</th>
                <th></th>
              </tr>
            </thead>
            <tbody>
              {courses.map((c, idx) => (
                <tr key={idx}>
                  <td>{c.termCode}</td>
                  <td>{c.section}</td>
                  <td>{c.courseName}</td>
                  <td>
                    <button
                      style={buttonStyle}
                      onClick={() => deleteCourse(c)}
                    >
                      Delete
                    </button>
                  </td>
                </tr>
              ))}
              {courses.length === 0 && <tr><td colSpan="4">No courses found</td></tr>}
            </tbody>
          </table>
        )}
      </section>

      {/* ADD MEMBER */}
      <section style={sectionStyle}>
        <h2>Add Member</h2>
        <form onSubmit={handleAddMember}>
          {Object.entries(addMember).map(([field, value]) => (
            <input
              key={field}
              style={inputStyle}
              placeholder={field}
              value={value}
              onChange={(e) =>
                setAddMember({ ...addMember, [field]: e.target.value })
              }
            />
          ))}
          <button style={buttonStyle}>Add Member</button>
        </form>
      </section>

      {/* LIST MEMBERS */}
      <section style={sectionStyle}>
        <h2>List Members</h2>
        <input
          style={inputStyle}
          type="number"
          placeholder="Term Code"
          value={memberQuery.termCode}
          onChange={(e) =>
            setMemberQuery({ ...memberQuery, termCode: e.target.value })
          }
        />
        <input
          style={inputStyle}
          type="number"
          placeholder="Section"
          value={memberQuery.section}
          onChange={(e) =>
            setMemberQuery({ ...memberQuery, section: e.target.value })
          }
        />
        <button style={buttonStyle} onClick={handleListMembers}>
          Load Members
        </button>

        <table border="1" cellPadding="6" style={{ width: "100%", marginTop: "10px" }}>
          <thead>
            <tr>
              <th>ID</th>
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
                  <button style={buttonStyle} onClick={() => deleteMember(m.memberID)}>
                    Delete
                  </button>
                </td>
              </tr>
            ))}
            {members.length === 0 && <tr><td colSpan="4">No members found</td></tr>}
          </tbody>
        </table>
      </section>

      {/* CSV UPLOAD */}
      <section style={sectionStyle}>
        <h2>CSV Upload</h2>
        <form onSubmit={handleCsvUpload}>
          <input
            style={inputStyle}
            type="number"
            placeholder="Term Code"
            value={csvUpload.termCode}
            onChange={(e) =>
              setCsvUpload({ ...csvUpload, termCode: e.target.value })
            }
          />
          <input
            style={inputStyle}
            type="number"
            placeholder="Section"
            value={csvUpload.section}
            onChange={(e) =>
              setCsvUpload({ ...csvUpload, section: e.target.value })
            }
          />
          <textarea
            style={{ ...inputStyle, height: "120px" }}
            placeholder="Paste CSV here"
            value={csvUpload.csv}
            onChange={(e) =>
              setCsvUpload({ ...csvUpload, csv: e.target.value })
            }
          />
          <button style={buttonStyle} type="submit">
            Upload CSV
          </button>
        </form>
      </section>
    </div>
  );
}
