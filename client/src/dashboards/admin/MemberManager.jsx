import { useEffect, useState } from "react";
import api from "../../api/http";

/**
 * Props:
 *   course = { termCode, section, courseName }
 *
 * This manages ONLY the members in that specific course:
 * - loads students/TAs via GET /courses/:termCode/:section
 * - adds members via POST /courses/:termCode/:section/members
 * - removes members via POST /courses/:termCode/:section/members/delete
 */
// ==================================================================
// MEMBER MANAGER
// ==================================================================
// Allows admins to view and manage members (Students/TAs) specifically
// within the context of a selected course.
export default function MemberManager({ course }) {
  const [members, setMembers] = useState([]);
  const [loading, setLoading] = useState(true);

  const [newMember, setNewMember] = useState({
    memberID: "",
    firstName: "",
    lastName: "",
    role: "student",
  });

  const [csvText, setCsvText] = useState("");

  async function loadMembers() {
    setLoading(true);
    try {
      const res = await api.get(
        `/courses/${course.termCode}/${course.section}`
      );
      const data = res.data.data || res.data;
      setMembers(Array.isArray(data) ? data : []);
    } catch (err) {
      console.error("Error loading course members:", err);
      setMembers([]);
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    loadMembers();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [course.termCode, course.section]);

  // ------------- Add single member -------------
  async function handleAddMember(e) {
    e.preventDefault();
    const { memberID, firstName, lastName, role } = newMember;
    if (!memberID || !firstName || !lastName) {
      alert("Please fill all fields.");
      return;
    }

    try {
      await api.post(
        `/courses/${course.termCode}/${course.section}/members`,
        {
          members: [
            {
              memberID,
              firstName,
              lastName,
              role,
            },
          ],
        }
      );
      alert("Member added to course.");
      setNewMember({
        memberID: "",
        firstName: "",
        lastName: "",
        role: "student",
      });
      await loadMembers();
    } catch (err) {
      alert(
        "Failed to add member: " +
        (err.response?.data?.error || err.message)
      );
    }
  }

  // ------------- Remove member -------------
  async function handleRemoveMember(memberID) {
    if (!window.confirm("Remove this member from the course?")) return;
    try {
      await api.post(
        `/courses/${course.termCode}/${course.section}/members/delete`,
        { memberIDs: [memberID] }
      );
      alert("Member removed.");
      await loadMembers();
    } catch (err) {
      alert(
        "Failed to remove member: " +
        (err.response?.data?.error || err.message)
      );
    }
  }

  // ------------- CSV import -------------
  /**
   * CSV format (header row required):
   * memberID,firstName,lastName,role
   */
  async function handleCsvImport(e) {
    e.preventDefault();
    if (!csvText.trim()) {
      alert("Paste CSV text first.");
      return;
    }

    try {
      const lines = csvText
        .split(/\r?\n/)
        .map((l) => l.trim())
        .filter(Boolean);
      if (lines.length <= 1) {
        alert("CSV must include a header and at least one data row.");
        return;
      }

      const header = lines[0].split(",").map((h) => h.trim().toLowerCase());
      const idxMemberID = header.indexOf("memberid");
      const idxFirst = header.indexOf("firstname");
      const idxLast = header.indexOf("lastname");
      const idxRole = header.indexOf("role");

      if (idxMemberID === -1 || idxFirst === -1 || idxLast === -1) {
        alert("CSV must have memberID, firstName, lastName columns.");
        return;
      }

      const membersToAdd = [];

      for (let i = 1; i < lines.length; i++) {
        const cols = lines[i].split(",").map((c) => c.trim());
        if (!cols[idxMemberID]) continue;

        const memberID = cols[idxMemberID];
        const firstName = cols[idxFirst];
        const lastName = cols[idxLast];
        const roleRaw = idxRole === -1 ? "student" : cols[idxRole] || "student";
        const role = ["student", "ta", "admin"].includes(roleRaw)
          ? roleRaw
          : "student";

        membersToAdd.push({ memberID, firstName, lastName, role });
      }

      if (membersToAdd.length === 0) {
        alert("No valid rows found in CSV.");
        return;
      }

      await api.post(
        `/courses/${course.termCode}/${course.section}/members`,
        { members: membersToAdd }
      );
      alert(`Imported ${membersToAdd.length} members into the course.`);
      setCsvText("");
      await loadMembers();
    } catch (err) {
      alert(
        "CSV import failed: " +
        (err.response?.data?.error || err.message)
      );
    }
  }

  return (
    <div style={{ border: "1px solid #ccc", padding: "12px", marginTop: "8px" }}>
      {/* Add single member form */}
      <h4>Add Single Member</h4>
      <form
        onSubmit={handleAddMember}
        style={{ display: "flex", flexWrap: "wrap", gap: "6px" }}
      >
        <input
          placeholder="Member ID"
          value={newMember.memberID}
          onChange={(e) =>
            setNewMember({ ...newMember, memberID: e.target.value })
          }
          required
        />
        <input
          placeholder="First Name"
          value={newMember.firstName}
          onChange={(e) =>
            setNewMember({ ...newMember, firstName: e.target.value })
          }
          required
        />
        <input
          placeholder="Last Name"
          value={newMember.lastName}
          onChange={(e) =>
            setNewMember({ ...newMember, lastName: e.target.value })
          }
          required
        />
        <select
          value={newMember.role}
          onChange={(e) =>
            setNewMember({ ...newMember, role: e.target.value })
          }
        >
          <option value="student">Student</option>
          <option value="ta">TA</option>
          <option value="admin">Admin</option>
        </select>
        <button type="submit">Add</button>
      </form>

      {/* CSV bulk import */}
      <h4 style={{ marginTop: "10px" }}>Bulk Import (CSV Text)</h4>
      <form onSubmit={handleCsvImport}>
        <textarea
          rows={4}
          style={{ width: "100%" }}
          placeholder={"memberID,firstName,lastName,role\n251234567,Jane,Doe,student"}
          value={csvText}
          onChange={(e) => setCsvText(e.target.value)}
        />
        <button type="submit" style={{ marginTop: "4px" }}>
          Import CSV
        </button>
      </form>

      {/* Members list */}
      <h4 style={{ marginTop: "14px" }}>Current Members</h4>
      {loading ? (
        <p>Loading…</p>
      ) : members.length === 0 ? (
        <p>No students/TA assigned to this course.</p>
      ) : (
        <table border="1" cellPadding="6" style={{ width: "100%" }}>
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
                  <button onClick={() => handleRemoveMember(m.memberID)}>
                    Remove
                  </button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      )}
    </div>
  );
}