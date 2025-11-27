import { useEffect, useState } from "react";
import api from "../../api/http";
import CoursesPanel from "./CoursesPanel";
import { useAuth } from "../../auth/AuthContext";
import { useNavigate } from "react-router-dom";
import CourseManager from "../ta/CourseManager";

// ==================================================================
// ADMIN DASHBOARD
// ==================================================================
// The main dashboard for administrators.
// Features:
// 1. User Management: Create, delete, and reset passwords for users.
// 2. Course Management: Create and delete courses (via CoursesPanel).
// 3. "Act As TA": Manage course details (signup sheets, slots) as if they were a TA.
export default function AdminDashboard() {
  const { logout } = useAuth();
  const navigate = useNavigate();
  const [users, setUsers] = useState([]);
  const [form, setForm] = useState({
    username: "",
    password: "",
    firstName: "",
    lastName: "",
    role: "student",
    termCode: "",
    section: ""
  });

  // Admin Course Management State
  const [adminCourses, setAdminCourses] = useState([]);
  const [activeCourse, setActiveCourse] = useState(null);

  async function loadUsers() {
    const res = await api.get("/members");
    setUsers(res.data.data);
  }

  async function loadCourses() {
    try {
      const res = await api.get("/courses");
      setAdminCourses(res.data?.data || []);
    } catch (err) {
      console.error("Failed to load courses", err);
    }
  }

  function handleLogout() {
    logout();
    navigate("/login");
  }

  useEffect(() => {
    loadUsers();
    loadCourses();
  }, []);

  async function createUser(e) {
    e.preventDefault();

    try {
      await api.post("/members", form);
      alert("User created!");
      setForm({
        username: "",
        password: "",
        firstName: "",
        lastName: "",
        role: "student",
        termCode: "",
        section: ""
      });
      loadUsers();
    } catch (err) {
      alert("Error: " + err.response?.data?.error);
    }
  }

  async function deleteUser(memberID) {
    if (!confirm("Delete this user?")) return;
    await api.delete(`/members/${memberID}`);
    loadUsers();
  }

  async function resetPassword(memberID) {
    const newPw = prompt("Enter new password:");
    if (!newPw) return;

    await api.post(`/members/${memberID}/reset-password`, {
      password: newPw
    });
    alert("Password reset!");
  }

  return (
    <div>
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: "20px" }}>
        <h1>Admin Dashboard</h1>
        <div style={{ display: "flex", gap: "10px" }}>
          <button onClick={() => navigate("/change-password")}>Change Password</button>
          <button
            onClick={handleLogout}
            style={{ background: "#d9534f", color: "white" }}
          >
            Logout
          </button>
        </div>
      </div>

      <hr />

      {/* COURSE MANAGEMENT SECTION */}
      <div style={{ padding: "20px", border: "1px solid #ccc", margin: "20px 0", background: "#f9f9f9" }}>
        <h2>Course Management</h2>
        <p>Select a course to manage as if you were a TA.</p>
        <select
          value={activeCourse ? `${activeCourse.termCode}-${activeCourse.section}` : ""}
          onChange={(e) => {
            const val = e.target.value;
            if (!val) {
              setActiveCourse(null);
              return;
            }
            const [t, s] = val.split("-");
            const found = adminCourses.find(c => String(c.termCode) === t && String(c.section) === s);
            setActiveCourse(found || null);
          }}
          style={{ padding: "8px", fontSize: "16px", width: "100%", marginBottom: "20px" }}
        >
          <option value="">-- Select a Course to Manage --</option>
          {adminCourses.map(c => (
            <option key={`${c.termCode}-${c.section}`} value={`${c.termCode}-${c.section}`}>
              {c.courseName} ({c.termCode} / {c.section})
            </option>
          ))}
        </select>

        {activeCourse && (
          <CourseManager
            user={{ role: 'admin' }}
            activeCourse={activeCourse}
            setActiveCourse={setActiveCourse}
            reloadCourses={loadCourses}
            taCourses={adminCourses} // pass all courses as "taCourses" so list appears
          />
        )}
      </div>

      <hr />

      <h2>Create User</h2>
      <form onSubmit={createUser} style={{ padding: "20px", border: "1px solid #ccc" }}>
        <input
          placeholder="Username"
          value={form.username}
          onChange={e => setForm({ ...form, username: e.target.value })}
          required
        />
        <input
          placeholder="Password"
          value={form.password}
          onChange={e => setForm({ ...form, password: e.target.value })}
          required
        />
        <input
          placeholder="First Name"
          value={form.firstName}
          onChange={e => setForm({ ...form, firstName: e.target.value })}
          required
        />
        <input
          placeholder="Last Name"
          value={form.lastName}
          onChange={e => setForm({ ...form, lastName: e.target.value })}
          required
        />
        <select
          value={form.role}
          onChange={e => setForm({ ...form, role: e.target.value })}
        >
          <option value="student">Student</option>
          <option value="ta">TA</option>
          <option value="admin">Admin</option>
        </select>

        {(form.role !== "admin") && (
          <>
            <input
              placeholder="Term Code"
              value={form.termCode}
              onChange={e => setForm({ ...form, termCode: e.target.value })}
              required
            />
            <input
              placeholder="Section"
              value={form.section}
              onChange={e => setForm({ ...form, section: e.target.value })}
              required
            />
          </>
        )}

        <button type="submit">Create User</button>
      </form>

      <h2>All Users</h2>
      <table border="1" cellPadding="8">
        <thead>
          <tr>
            <th>Username</th>
            <th>Name</th>
            <th>Role</th>
            <th>Term</th>
            <th>Section</th>
            <th>Actions</th>
          </tr>
        </thead>

        <tbody>
          {users.map(u => (
            <tr key={u.memberID}>
              <td>{u.username}</td>
              <td>{u.firstName} {u.lastName}</td>
              <td>{u.role}</td>
              <td>{u.termCode || "-"}</td>
              <td>{u.section || "-"}</td>
              <td>
                <button onClick={() => resetPassword(u.memberID)}>Reset PW</button>
                <button onClick={() => deleteUser(u.memberID)}>Delete</button>
              </td>
            </tr>
          ))}
        </tbody>

      </table>

      <hr style={{ margin: "20px 0" }} />
      <CoursesPanel courses={adminCourses} onRefresh={loadCourses} />
    </div>
  );
}