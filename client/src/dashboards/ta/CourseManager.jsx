// client/src/ta/CourseManager.jsx
import { useState } from "react";
import api from "../../api/http";

export default function CourseManager({ user, activeCourse, taCourses, reloadCourses, setActiveCourse}) {
  const [courseForm, setCourseForm] = useState({
    termCode: "",
    courseName: "",
    section: "",
  });

  const [members, setMembers] = useState([]);
  const [addMember, setAddMember] = useState({
    memberID: "",
    firstName: "",
    lastName: "",
    role: "student",
  });

  const [csvUpload, setCsvUpload] = useState({ csv: "" });
  const [loadingMembers, setLoadingMembers] = useState(false);

  const sectionStyle = {
    background: "whitesmoke",
    padding: "16px",
    border: "1px solid #ccc",
    borderRadius: "6px",
    marginTop: "20px",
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

  const disabledNote = !activeCourse && (
    <p style={{ color: "red" }}>
      Select an active course at the top of the page to use these tools.
    </p>
  );

  // -------------------------------------------------------------------
  // CREATE COURSE *AND* attach this TA to it
  // -------------------------------------------------------------------
  async function handleCreateCourse(e) {
    e.preventDefault();
  
    const t = Number(courseForm.termCode);
    const s = Number(courseForm.section);
    const name = courseForm.courseName.trim();
  
    if (!t || !s || !name) {
      alert("Please fill all course fields.");
      return;
    }
  
    try {
      // 1) Create course
      await api.post("/courses", {
        termCode: t,
        courseName: name,
        section: s,
      });
  
      // 2) Attach current TA to this course
      await api.post("/my-courses", {
        termCode: t,
        section: s,
      });
  
      alert("Course created and you are now the TA for it.");
  
      // Clear form
      setCourseForm({ termCode: "", courseName: "", section: "" });
  
      // Refresh TA courses list
      await reloadCourses();
  
      // 3) ✅ Immediately set this as the active course in the top selector
      if (typeof setActiveCourse === "function") {
        setActiveCourse({
          termCode: t,
          section: s,
          courseName: name,
        });
      }
    } catch (err) {
      alert(err.response?.data?.error || "Error creating course");
    }
  }
  
  // -------------------------------------------------------------------
  // MEMBERS for ACTIVE COURSE
  // -------------------------------------------------------------------
  async function loadMembers() {
    if (!activeCourse) return;
    setLoadingMembers(true);
    try {
      const res = await api.get(
        `/courses/${activeCourse.termCode}/${activeCourse.section}`
      );
      setMembers(res.data?.data || []);
    } catch (err) {
      alert("Failed to load members");
    } finally {
      setLoadingMembers(false);
    }
  }

  async function handleAddMember(e) {
    e.preventDefault();
    if (!activeCourse) {
      alert("Select a course at the top first.");
      return;
    }
  
    // Prevent TA from adding themselves by mistake
    if (addMember.memberID.trim() === user.memberID) {
      alert("You cannot add yourself to a course as a student.");
      return;
    }
  
    const payload = {
      members: [
        {
          memberID: addMember.memberID.trim(),
          firstName: addMember.firstName.trim(),
          lastName: addMember.lastName.trim(),
          role: "student", // always enforced
        },
      ],
    };
  
    try {
      await api.post(
        `/courses/${activeCourse.termCode}/${activeCourse.section}/members`,
        payload
      );
      alert("Member added to course.");
      setAddMember({
        memberID: "",
        firstName: "",
        lastName: "",
        role: "student",
      });
      await loadMembers();
    } catch (err) {
      alert(err.response?.data?.error || "Failed to add member");
    }
  }
  

  async function deleteMember(m) {
    if (!activeCourse) return;
    if (!window.confirm(`Remove ${m.memberID} from this course?`)) return;

    try {
      await api.post(
        `/courses/${activeCourse.termCode}/${activeCourse.section}/members/delete`,
        { memberIDs: [m.memberID] }
      );
      await loadMembers();
    } catch (err) {
      alert(err.response?.data?.error || "Failed to delete member");
    }
  }

  // -------------------------------------------------------------------
  // CSV UPLOAD for ACTIVE COURSE
  // -------------------------------------------------------------------
  async function handleCsvUpload(e) {
    e.preventDefault();
    if (!activeCourse) {
      alert("Select a course first.");
      return;
    }

    try {
      await api.post(
        `/courses/${activeCourse.termCode}/${activeCourse.section}/upload`,
        { csv: csvUpload.csv }
      );
      alert("CSV uploaded.");
      setCsvUpload({ csv: "" });
      await loadMembers();
    } catch (err) {
      alert(err.response?.data?.error || "CSV upload failed");
    }
  }

  // -------------------------------------------------------------------
// DELETE CURRENT COURSE
// -------------------------------------------------------------------
async function handleDeleteCourse() {
  if (!activeCourse) {
    alert("Select a course first.");
    return;
  }

  const { termCode, section, courseName } = activeCourse;

  if (!window.confirm(
    `Delete course ${termCode} / ${section} — "${courseName}"?\n
This will delete:
• All signup sheets
• All slots
• All grades

This cannot be undone.`
  )) {
    return;
  }

  try {
    await api.delete(`/courses/${termCode}/${section}`);

    alert("Course deleted.");

    // Refresh TA course list
    await reloadCourses();

    // Reset active course
    if (typeof setActiveCourse === "function") {
      setActiveCourse(null);
    }

    // Clear UI tables/forms
    setMembers([]);
    setCsvUpload({ csv: "" });

  } catch (err) {
    alert(err.response?.data?.error || "Failed to delete course");
  }
}



  return (
    <div>
      <h2>Course Manager (TA Tools)</h2>
      <p>
        Active course (from top selector):{" "}
        {activeCourse
          ? `${activeCourse.termCode} / ${activeCourse.section} — ${activeCourse.courseName}`
          : "None"}
      </p>

      {/* CREATE COURSE */}
      <section style={sectionStyle}>
        <h3>Create New Course</h3>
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
      {/* DELETE CURRENT COURSE */}
{activeCourse && (
  <section style={sectionStyle}>
    <h3>Delete Current Course</h3>
    <p style={{ color: "red" }}>
      Deleting this course will remove:
      <br />• Signup sheets
      <br />• Slots
      <br />• Grades
      <br />• Students for this course
      <br />
      <b>This cannot be undone.</b>
    </p>

    <button
      style={{
        padding: "8px",
        background: "red",
        color: "white",
        border: "none",
        borderRadius: "4px",
        cursor: "pointer",
      }}
      onClick={handleDeleteCourse}
    >
      Delete Course ({activeCourse.termCode} / {activeCourse.section})
    </button>
  </section>
)}


      {/* MEMBERS + CSV for ACTIVE COURSE */}
      <section style={sectionStyle}>
        <h3>Manage Students in Active Course</h3>
        {!activeCourse ? (
          disabledNote
        ) : (
          <>
            <button style={buttonStyle} type="button" onClick={loadMembers}>
              Load Members
            </button>

            {loadingMembers ? (
              <p>Loading members…</p>
            ) : (
              <table
                border="1"
                cellPadding="6"
                style={{ width: "100%", marginTop: "10px" }}
              >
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
                        <button
                          style={buttonStyle}
                          type="button"
                          onClick={() => deleteMember(m)}
                        >
                          Delete
                        </button>
                      </td>
                    </tr>
                  ))}
                  {members.length === 0 && (
                    <tr>
                      <td colSpan="4">No members in this course yet.</td>
                    </tr>
                  )}
                </tbody>
              </table>
            )}

<h4 style={{ marginTop: "16px" }}>Add Single Member</h4>
<form onSubmit={handleAddMember}>
  <input
    style={inputStyle}
    placeholder="Member ID (login ID / student #)"
    value={addMember.memberID}
    onChange={(e) =>
      setAddMember({ ...addMember, memberID: e.target.value })
    }
    required
  />
  <input
    style={inputStyle}
    placeholder="First Name"
    value={addMember.firstName}
    onChange={(e) =>
      setAddMember({ ...addMember, firstName: e.target.value })
    }
    required
  />
  <input
    style={inputStyle}
    placeholder="Last Name"
    value={addMember.lastName}
    onChange={(e) =>
      setAddMember({ ...addMember, lastName: e.target.value })
    }
    required
  />

  {/* FORCE STUDENT ROLE — TAs CANNOT BE CREATED OR MODIFIED FROM HERE */}
  <select style={inputStyle} disabled>
    <option value="student">student</option>
  </select>

  <button style={buttonStyle} type="submit">
    Add Member
  </button>
</form>


            <h4 style={{ marginTop: "16px" }}>CSV Upload (Active Course)</h4>
            <form onSubmit={handleCsvUpload}>
              <textarea
                style={{ ...inputStyle, height: "120px" }}
                placeholder="Paste CSV here"
                value={csvUpload.csv}
                onChange={(e) =>
                  setCsvUpload({ csv: e.target.value })
                }
              />
              <button style={buttonStyle} type="submit">
                Upload CSV
              </button>
            </form>
          </>
        )}
      </section>
    </div>
  );
}
