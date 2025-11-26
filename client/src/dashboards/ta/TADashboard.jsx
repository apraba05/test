// client/src/ta/TADashboard.jsx
import { useEffect, useState } from "react";
import api from "../../api/http.js";
import { useAuth } from "../../auth/AuthContext";
import CourseManager from "./CourseManager.jsx";

// Simple date/time formatting
function formatDateTime(value) {
  if (!value) return "";
  const d = new Date(value);
  if (isNaN(d.getTime())) return value;
  return d.toLocaleString();
}

export default function TADashboard() {
  const { user } = useAuth(); // TA info from token

  // ---------- COURSES (multi-course TA) ----------
  const [taCourses, setTaCourses] = useState([]);
  const [activeCourse, setActiveCourse] = useState(null);
  const [loadingCourses, setLoadingCourses] = useState(true);

  // ---------- SIGNUP SHEETS / SLOTS ----------
  const [sheets, setSheets] = useState([]);
  const [loadingSheets, setLoadingSheets] = useState(true);

  const [newSheet, setNewSheet] = useState({
    assignmentName: "",
    notBefore: "",
    notAfter: "",
  });

  const [selectedSheet, setSelectedSheet] = useState(null);

  const [slots, setSlots] = useState([]);
  const [loadingSlots, setLoadingSlots] = useState(false);

  const [addSlot, setAddSlot] = useState({
    start: "",
    slotDuration: "",
    numSlots: "",
    maxMembers: "",
  });

  const [editSlot, setEditSlot] = useState({
    slotID: null,
    start: "",
    slotDuration: "",
    maxMembers: "",
  });

  const [selectedSlot, setSelectedSlot] = useState(null);
  const [slotMembers, setSlotMembers] = useState([]);
  const [loadingMembers, setLoadingMembers] = useState(false);

  // ---------- STYLES ----------
  const sectionStyle = {
    border: "1px solid #ccc",
    borderRadius: "6px",
    padding: "15px",
    margin: "10px",
    backgroundColor: "#f5f5f5",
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

  // =====================================================================
//  LOAD TA COURSES
// =====================================================================
async function loadMyCourses() {
  setLoadingCourses(true);
  try {
    const res = await api.get("/my-courses");

    // ✅ Backend returns { ok: true, data: [...] }
    const rows = res.data?.data ?? [];
    const list = Array.isArray(rows) ? rows : [];

    setTaCourses(list);

    // ✅ If nothing selected yet, pick the first course
    if (!activeCourse && list.length > 0) {
      setActiveCourse(list[0]);
    }
  } catch (err) {
    console.error("Error loading TA courses:", err);
    setTaCourses([]);
  } finally {
    setLoadingCourses(false);
  }
}

  
  useEffect(() => {
    if (user?.memberID) {
      loadMyCourses();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [user?.memberID]);

  // =====================================================================
  //  LOAD SIGN-UP SHEETS FOR ACTIVE COURSE
  // =====================================================================
  async function loadSheetsForActiveCourse(course = activeCourse) {
    setSelectedSheet(null);
    setSlots([]);
    setSelectedSlot(null);
    setSlotMembers([]);
    setLoadingSheets(true);

    try {
      if (!course) {
        setSheets([]);
        return;
      }

      const { termCode, section } = course;
      const res = await api.get(`/signup-sheets/${termCode}/${section}`);
      const rows = res.data?.data ?? res.data ?? [];
      setSheets(Array.isArray(rows) ? rows : []);
    } catch (err) {
      console.error("Error loading signup sheets:", err);
      setSheets([]);
    } finally {
      setLoadingSheets(false);
    }
  }

  // Reload sheets whenever active course changes
  useEffect(() => {
    if (activeCourse) {
      loadSheetsForActiveCourse(activeCourse);
    } else {
      setSheets([]);
      setSelectedSheet(null);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [activeCourse]);

  // =====================================================================
  //  CREATE SIGN-UP SHEET (for active course)
  // =====================================================================
  async function handleCreateSheet(e) {
    e.preventDefault();

    if (!activeCourse) {
      alert("Select a course first.");
      return;
    }

    const { assignmentName, notBefore, notAfter } = newSheet;
    if (!assignmentName || !notBefore || !notAfter) {
      alert("Please fill all fields.");
      return;
    }

    const start = new Date(notBefore);
    const end = new Date(notAfter);
    if (isNaN(start) || isNaN(end)) {
      alert("Invalid date/time values.");
      return;
    }
    if (start >= end) {
      alert("Start (notBefore) must be before End (notAfter).");
      return;
    }

    try {
      const body = {
        termCode: activeCourse.termCode,
        section: activeCourse.section,
        assignmentName,
        notBefore,
        notAfter,
      };

      const res = await api.post("/signup-sheets", body);
      console.log("Created sheet:", res.data);
      alert("Signup sheet created.");

      setNewSheet({ assignmentName: "", notBefore: "", notAfter: "" });
      await loadSheetsForActiveCourse();
    } catch (err) {
      console.error("Error creating sheet:", err);
      alert(
        "Error creating sign-up sheet: " +
          (err.response?.data?.error || err.message)
      );
    }
  }

  // =====================================================================
  //  LOAD SLOTS FOR SELECTED SHEET
  // =====================================================================
  async function loadSlotsForSheet(sheet) {
    if (!sheet) return;

    setSelectedSheet(sheet);
    setSelectedSlot(null);
    setSlotMembers([]);
    setLoadingSlots(true);

    try {
      const res = await api.get(`/signup-sheets/${sheet.signupSheetID}/slots`);
      const rows = res.data?.data ?? res.data ?? [];
      setSlots(Array.isArray(rows) ? rows : []);
    } catch (err) {
      console.error("Error loading slots:", err);
      setSlots([]);
    } finally {
      setLoadingSlots(false);
    }
  }

  // =====================================================================
  //  ADD SLOTS TO CURRENT SHEET
  // =====================================================================
  async function handleAddSlots(e) {
    e.preventDefault();
    if (!selectedSheet) {
      alert("Select a signup sheet first.");
      return;
    }

    const { start, slotDuration, numSlots, maxMembers } = addSlot;

    if (!start || !slotDuration || !numSlots || !maxMembers) {
      alert("Please fill all slot fields.");
      return;
    }

    const startDt = new Date(start);
    const sheetStart = new Date(selectedSheet.notBefore);
    const sheetEnd = new Date(selectedSheet.notAfter);

    if (startDt < sheetStart || startDt > sheetEnd) {
      alert("Slot start must be between the signup sheet's Start and End time.");
      return;
    }

    const body = {
      start,
      slotDuration: Number(slotDuration),
      numSlots: Number(numSlots),
      maxMembers: Number(maxMembers),
    };

    try {
      await api.post(
        `/signup-sheets/${selectedSheet.signupSheetID}/slots`,
        body
      );

      alert("Slots added successfully.");
      await loadSlotsForSheet(selectedSheet);

      setAddSlot({
        start: "",
        slotDuration: "",
        numSlots: "",
        maxMembers: "",
      });
    } catch (err) {
      console.error("Error adding slots:", err);
      alert(
        "Error adding slots: " +
          (err.response?.data?.error || err.message)
      );
    }
  }

  // =====================================================================
  //  LOAD MEMBERS FOR SELECTED SLOT
  // =====================================================================
  async function loadMembersForSlot(slot) {
    setSelectedSlot(slot);
    setLoadingMembers(true);
    setSlotMembers([]);

    try {
      const res = await api.get(`/slots/${slot.slotID}/members`);
      const rows = res.data?.data ?? res.data ?? [];
      setSlotMembers(Array.isArray(rows) ? rows : []);
    } catch (err) {
      console.error("Error loading slot members:", err);
      setSlotMembers([]);
    } finally {
      setLoadingMembers(false);
    }
  }

  // =====================================================================
  //  EDIT / DELETE SLOTS
  // =====================================================================
  function startEditSlot(slot) {
    setEditSlot({
      slotID: slot.slotID,
      start: slot.start ? slot.start.slice(0, 16) : "",
      slotDuration: slot.slotDuration || "",
      maxMembers: slot.maxMembers || "",
    });
  }

  async function handleEditSlot(e) {
    e.preventDefault();

    const { slotID, start, slotDuration, maxMembers } = editSlot;
    if (!slotID) {
      alert("No slot selected for editing.");
      return;
    }

    if (!start || !slotDuration || !maxMembers) {
      alert("Please fill all fields for the slot.");
      return;
    }

    const body = {
      start,
      slotDuration: Number(slotDuration),
      maxMembers: Number(maxMembers),
    };

    try {
      await api.patch(`/slots/${slotID}`, body);
      alert("Slot updated.");

      setEditSlot({ slotID: null, start: "", slotDuration: "", maxMembers: "" });
      if (selectedSheet) {
        await loadSlotsForSheet(selectedSheet);
      }
    } catch (err) {
      console.error("Error updating slot:", err);
      alert(
        "Error updating slot: " +
          (err.response?.data?.error || err.message)
      );
    }
  }

  async function handleDeleteSlot(slot) {
    if (!window.confirm(`Delete slot ${slot.slotID}?`)) return;

    try {
      await api.delete(`/slots/${slot.slotID}`);
      alert("Slot deleted.");

      if (selectedSheet) {
        await loadSlotsForSheet(selectedSheet);
      }
    } catch (err) {
      console.error("Error deleting slot:", err);
      alert(
        "Error deleting slot: " +
          (err.response?.data?.error || err.message)
      );
    }
  }

  // =====================================================================
  //  GRADE A STUDENT IN THE CURRENT SHEET (simple version)
//  (backend still enforces comment rules etc.)
// =====================================================================
  async function gradeStudent(member) {
    if (!selectedSheet) {
      alert("No signup sheet selected.");
      return;
    }

    const gradeStr = prompt(
      `Enter grade for ${member.firstName} ${member.lastName} (0–999):`
    );
    if (gradeStr == null) return;

    const grade = Number(gradeStr);
    if (!Number.isFinite(grade) || grade < 0 || grade > 999) {
      alert("Invalid grade.");
      return;
    }

    const comment = prompt("Optional comment (required when modifying):") || "";

    try {
      const res = await api.post("/grades", {
        memberID: member.memberID,
        signupSheetID: selectedSheet.signupSheetID,
        grade,
        comment,
      });
      console.log("Saved grade:", res.data);
      alert("Grade saved.");
    } catch (err) {
      console.error("Error saving grade:", err);
      alert(
        "Error saving grade: " +
          (err.response?.data?.error || err.message)
      );
    }
  }

  async function deleteSheet(sheet) {
    if (!window.confirm(`Delete signup sheet "${sheet.assignmentName}" (ID ${sheet.signupSheetID})?`))
      return;
  
    try {
      await api.delete(`/signup-sheets/${sheet.signupSheetID}`);
      alert("Signup sheet deleted.");
      await loadSheetsForActiveCourse();
    } catch (err) {
      alert(err.response?.data?.error || "Failed to delete signup sheet");
    }
  }
  

  // =====================================================================
  //  RENDER
  // =====================================================================
  return (
    <div style={{ padding: "20px" }}>
      <h1>TA Dashboard</h1>
      <p>
        Logged in as <b>{user?.firstName} {user?.lastName}</b> ({user?.role})
      </p>

      {/* ---------- ACTIVE COURSE SELECTOR ---------- */}
      <section style={{ ...sectionStyle, marginTop: "20px" }}>
        <h2>Active Course</h2>
        {loadingCourses ? (
          <p>Loading your courses…</p>
        ) : taCourses.length === 0 ? (
          <p>No courses where you are a TA yet.</p>
        ) : (
          <>
            <label>
              Select course:{" "}
              <select
                value={
                  activeCourse
                    ? `${activeCourse.termCode}:${activeCourse.section}`
                    : ""
                }
                onChange={(e) => {
                  const [tStr, sStr] = e.target.value.split(":");
                  const t = Number(tStr);
                  const s = Number(sStr);
                  const found = taCourses.find(
                    (c) => c.termCode === t && c.section === s
                  );
                  setActiveCourse(found || null);
                }}
              >
                {taCourses.map((c) => (
                  <option
                    key={`${c.termCode}-${c.section}`}
                    value={`${c.termCode}:${c.section}`}
                  >
                    {c.termCode} / {c.section} — {c.courseName}
                  </option>
                ))}
              </select>
            </label>
            {activeCourse && (
              <p style={{ marginTop: "6px" }}>
                Currently managing:{" "}
                <b>
                  {activeCourse.termCode} / {activeCourse.section} —{" "}
                  {activeCourse.courseName}
                </b>
              </p>
            )}
          </>
        )}
      </section>

      {/* ---------- MAIN GRID ---------- */}
      <div
        style={{
          display: "grid",
          gridTemplateColumns: "1fr 1fr 1fr",
          gap: "10px",
          alignItems: "flex-start",
          marginTop: "10px",
        }}
      >
        {/* -------- COLUMN 1: SIGN-UP SHEETS -------- */}
        <section style={sectionStyle}>
          <h2>Sign-Up Sheets</h2>
          {!activeCourse ? (
            <p style={{ color: "red" }}>
              Select a course above to create and manage sign-up sheets.
            </p>
          ) : (
            <>
              <h3>Create Sign-Up Sheet</h3>
              <form
                onSubmit={handleCreateSheet}
                style={{ display: "flex", flexDirection: "column", gap: "6px" }}
              >
                <input
                  type="text"
                  placeholder="Assignment Name"
                  value={newSheet.assignmentName}
                  onChange={(e) =>
                    setNewSheet({ ...newSheet, assignmentName: e.target.value })
                  }
                  required
                />
                <label>
                  Start (notBefore):
                  <input
                    type="datetime-local"
                    value={newSheet.notBefore}
                    onChange={(e) =>
                      setNewSheet({ ...newSheet, notBefore: e.target.value })
                    }
                    required
                  />
                </label>
                <label>
                  End (notAfter):
                  <input
                    type="datetime-local"
                    value={newSheet.notAfter}
                    onChange={(e) =>
                      setNewSheet({ ...newSheet, notAfter: e.target.value })
                    }
                    required
                  />
                </label>
                <button type="submit" style={buttonStyle}>
                  Create Sheet
                </button>
              </form>
            </>
          )}

          <h3 style={{ marginTop: "12px" }}>Existing Sheets</h3>
          {loadingSheets ? (
            <p>Loading…</p>
          ) : sheets.length === 0 ? (
            <p>No signup sheets for this course yet.</p>
          ) : (
            <table
              border="1"
              cellPadding="4"
              style={{ width: "100%", fontSize: "13px" }}
            >
              <thead>
                <tr>
                  <th>ID</th>
                  <th>Assignment</th>
                  <th>Start</th>
                  <th>End</th>
                  <th></th>
                </tr>
              </thead>
              <tbody>
                {sheets.map((s) => (
                  <tr key={s.signupSheetID}>
                    <td>{s.signupSheetID}</td>
                    <td>{s.assignmentName}</td>
                    <td>{formatDateTime(s.notBefore)}</td>
                    <td>{formatDateTime(s.notAfter)}</td>
                    <td>
  <button
    style={smallButtonStyle}
    onClick={() => loadSlotsForSheet(s)}
  >
    Slots
  </button>

  <button
    style={{ ...smallButtonStyle, backgroundColor: "red", borderColor: "red" }}
    onClick={() => deleteSheet(s)}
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

        {/* -------- COLUMN 2: SLOTS -------- */}
        <section style={sectionStyle}>
          <h2>Slots</h2>

          {selectedSheet ? (
            <>
              <p>
                For sheet <b>{selectedSheet.assignmentName}</b> (ID{" "}
                {selectedSheet.signupSheetID})
              </p>

              <h3>Add Slots</h3>
              <form
                onSubmit={handleAddSlots}
                style={{ display: "flex", flexDirection: "column", gap: "6px" }}
              >
                <label>
                  Slot Start (Full Date & Time):
                  <input
                    type="datetime-local"
                    value={addSlot.start}
                    onChange={(e) =>
                      setAddSlot({ ...addSlot, start: e.target.value })
                    }
                    required
                  />
                </label>
                <input
                  type="number"
                  min="1"
                  max="240"
                  placeholder="Slot Duration (mins)"
                  value={addSlot.slotDuration}
                  onChange={(e) =>
                    setAddSlot({
                      ...addSlot,
                      slotDuration: e.target.value,
                    })
                  }
                  required
                />
                <input
                  type="number"
                  min="1"
                  max="50"
                  placeholder="Number of Slots"
                  value={addSlot.numSlots}
                  onChange={(e) =>
                    setAddSlot({ ...addSlot, numSlots: e.target.value })
                  }
                  required
                />
                <input
                  type="number"
                  min="1"
                  max="99"
                  placeholder="Max Members per Slot"
                  value={addSlot.maxMembers}
                  onChange={(e) =>
                    setAddSlot({ ...addSlot, maxMembers: e.target.value })
                  }
                  required
                />
                <button type="submit" style={buttonStyle}>
                  Add Slots
                </button>
              </form>

              <h3 style={{ marginTop: "12px" }}>Existing Slots</h3>
              {loadingSlots ? (
                <p>Loading…</p>
              ) : slots.length === 0 ? (
                <p>No slots for this sheet yet.</p>
              ) : (
                <table
                  border="1"
                  cellPadding="4"
                  style={{ width: "100%", fontSize: "13px" }}
                >
                  <thead>
                    <tr>
                      <th>ID</th>
                      <th>Start</th>
                      <th>Duration</th>
                      <th>Max</th>
                      <th></th>
                    </tr>
                  </thead>
                  <tbody>
                    {slots.map((slot) => (
                      <tr key={slot.slotID}>
                        <td>{slot.slotID}</td>
                        <td>{formatDateTime(slot.start)}</td>
                        <td>{slot.slotDuration}</td>
                        <td>{slot.maxMembers}</td>
                        <td>
                          <button
                            style={smallButtonStyle}
                            onClick={() => loadMembersForSlot(slot)}
                          >
                            Students
                          </button>
                          <button
                            style={smallButtonStyle}
                            onClick={() => startEditSlot(slot)}
                          >
                            Edit
                          </button>
                          <button
                            style={smallButtonStyle}
                            onClick={() => handleDeleteSlot(slot)}
                          >
                            Delete
                          </button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              )}

              {editSlot.slotID && (
                <>
                  <h3 style={{ marginTop: "10px" }}>
                    Modify Slot #{editSlot.slotID}
                  </h3>
                  <form
                    onSubmit={handleEditSlot}
                    style={{
                      display: "flex",
                      flexDirection: "column",
                      gap: "6px",
                    }}
                  >
                    <label>
                      Start time:
                      <input
                        type="datetime-local"
                        value={editSlot.start}
                        onChange={(e) =>
                          setEditSlot({ ...editSlot, start: e.target.value })
                        }
                        required
                      />
                    </label>
                    <input
                      type="number"
                      min="1"
                      max="240"
                      placeholder="Slot Duration (mins)"
                      value={editSlot.slotDuration}
                      onChange={(e) =>
                        setEditSlot({
                          ...editSlot,
                          slotDuration: e.target.value,
                        })
                      }
                      required
                    />
                    <input
                      type="number"
                      min="1"
                      max="99"
                      placeholder="Max Members"
                      value={editSlot.maxMembers}
                      onChange={(e) =>
                        setEditSlot({
                          ...editSlot,
                          maxMembers: e.target.value,
                        })
                      }
                      required
                    />
                    <button type="submit" style={buttonStyle}>
                      Save Changes
                    </button>
                  </form>
                </>
              )}
            </>
          ) : (
            <p>Select a signup sheet from the left to manage its slots.</p>
          )}
        </section>

        {/* -------- COLUMN 3: STUDENTS & GRADING -------- */}
        <section style={sectionStyle}>
          <h2>Students in Slot</h2>
          {selectedSlot ? (
            <>
              <p>
                Slot <b>{selectedSlot.slotID}</b> starting at{" "}
                {formatDateTime(selectedSlot.start)}
              </p>
              {loadingMembers ? (
                <p>Loading…</p>
              ) : slotMembers.length === 0 ? (
                <p>No students signed up for this slot.</p>
              ) : (
                <table
                  border="1"
                  cellPadding="4"
                  style={{ width: "100%", fontSize: "13px" }}
                >
                  <thead>
                    <tr>
                      <th>Student</th>
                      <th>MemberID</th>
                      <th></th>
                    </tr>
                  </thead>
                  <tbody>
                    {slotMembers.map((m) => (
                      <tr key={m.memberID}>
                        <td>
                          {m.firstName} {m.lastName}
                        </td>
                        <td>{m.memberID}</td>
                        <td>
                          <button
                            style={smallButtonStyle}
                            onClick={() => gradeStudent(m)}
                          >
                            Grade
                          </button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              )}
            </>
          ) : (
            <p>
              Select a slot in the middle column to see the enrolled students
              and grade them.
            </p>
          )}
        </section>
      </div>

      {/* ============ COURSE MANAGER (TA TOOLS) ============ */}
      <div style={{ marginTop: "30px" }}>
        <CourseManager
          user={user}
          activeCourse={activeCourse}
          taCourses={taCourses}
          reloadCourses={loadMyCourses}
          setActiveCourse={setActiveCourse}
        />
      </div>
    </div>
  );
}
