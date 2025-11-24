import { useEffect, useState } from "react";
import api from "../../api/http";
import { useAuth } from "../../auth/AuthContext";

/**
 * TA Dashboard
 *
 * - 3-column layout like Lab 3:
 *   1) Sign-up sheets
 *   2) Slots for selected sheet
 *   3) Students in selected slot + grading
 */

function formatDateTime(value) {
  if (!value) return "";
  const d = new Date(value);
  if (Number.isNaN(d.getTime())) return String(value);
  return d.toLocaleString();
}

export default function TADashboard() {
  const { user } = useAuth();

  // ---------- STATE ----------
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

  const [selectedSlot, setSelectedSlot] = useState(null);
  const [slotMembers, setSlotMembers] = useState([]);
  const [loadingMembers, setLoadingMembers] = useState(false);

  // add / edit slot forms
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

  // ---------- LOAD SHEETS ----------
  async function loadSheets() {
    setSelectedSheet(null);
    setSlots([]);
    setSelectedSlot(null);
    setSlotMembers([]);

    if (!user?.termCode || !user?.section) {
      setSheets([]);
      setLoadingSheets(false);
      return;
    }

    setLoadingSheets(true);
    try {
      const res = await api.get(
        `/signup-sheets/${user.termCode}/${user.section}`
      );
      // backend: ok(res, rows) => { ok:true, data:[...] }
      const rows = res.data?.data ?? res.data ?? [];
      setSheets(Array.isArray(rows) ? rows : []);
    } catch (err) {
      console.error("Error loading sheets:", err);
      setSheets([]);
    } finally {
      setLoadingSheets(false);
    }
  }

  useEffect(() => {
    loadSheets();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [user?.termCode, user?.section]);

  // ---------- CREATE SIGN-UP SHEET ----------
  async function handleCreateSheet(e) {
    e.preventDefault();
    const { assignmentName, notBefore, notAfter } = newSheet;

    if (!assignmentName || !notBefore || !notAfter) {
      alert("Please fill all sign-up sheet fields.");
      return;
    }

    const start = new Date(notBefore);
    const end = new Date(notAfter);
    if (Number.isNaN(start.getTime()) || Number.isNaN(end.getTime())) {
      alert("Invalid date/time.");
      return;
    }
    if (start >= end) {
      alert("Start time (notBefore) must be before end time (notAfter).");
      return;
    }

    try {
      const body = {
        termCode: Number(user.termCode),
        section: Number(user.section),
        assignmentName,
        notBefore,
        notAfter,
      };
      const res = await api.post("/signup-sheets", body);
      console.log("Created sheet:", res.data);
      alert("Signup sheet created.");
      setNewSheet({ assignmentName: "", notBefore: "", notAfter: "" });
      await loadSheets();
    } catch (err) {
      console.error("Error creating sheet:", err);
      alert(
        "Error creating sign-up sheet: " +
          (err.response?.data?.error || err.message)
      );
    }
  }

  // ---------- LOAD SLOTS FOR SHEET ----------
  async function loadSlotsForSheet(sheet) {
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

  // ---------- LOAD MEMBERS FOR SLOT ----------
  async function loadMembersForSlot(slot) {
    setSelectedSlot(slot);
    setLoadingMembers(true);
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

  // ---------- ADD SLOTS ----------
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

    const body = {
      start,
      slotDuration: Number(slotDuration),
      numSlots: Number(numSlots),
      maxMembers: Number(maxMembers),
    };

    try {
      const res = await api.post(
        `/signup-sheets/${selectedSheet.signupSheetID}/slots`,
        body
      );
      console.log("Added slots:", res.data);
      alert("Slots added.");
      setAddSlot({ start: "", slotDuration: "", numSlots: "", maxMembers: "" });
      await loadSlotsForSheet(selectedSheet);
    } catch (err) {
      console.error("Error adding slots:", err);
      alert(
        "Error adding slots: " +
          (err.response?.data?.error || err.message)
      );
    }
  }

  // ---------- PREPARE EDIT SLOT ----------
  function startEditSlot(slot) {
    setEditSlot({
      slotID: slot.slotID,
      start: slot.start ?? "",
      slotDuration: slot.slotDuration ?? "",
      maxMembers: slot.maxMembers ?? "",
    });
  }

  // ---------- SUBMIT EDIT SLOT ----------
  async function handleEditSlot(e) {
    e.preventDefault();
    if (!editSlot.slotID) {
      alert("No slot selected for editing.");
      return;
    }

    const { slotID, start, slotDuration, maxMembers } = editSlot;

    if (!start || !slotDuration || !maxMembers) {
      alert("Please fill all fields to modify the slot.");
      return;
    }

    const body = {
      start,
      slotDuration: Number(slotDuration),
      maxMembers: Number(maxMembers),
    };

    try {
      const res = await api.patch(`/slots/${slotID}`, body);
      console.log("Updated slot:", res.data);
      alert("Slot updated.");
      setEditSlot({ slotID: null, start: "", slotDuration: "", maxMembers: "" });
      if (selectedSheet) await loadSlotsForSheet(selectedSheet);
    } catch (err) {
      console.error("Error updating slot:", err);
      alert(
        "Error updating slot: " +
          (err.response?.data?.error || err.message)
      );
    }
  }

  // ---------- DELETE SLOT ----------
  async function handleDeleteSlot(slot) {
    if (!window.confirm(`Delete slot ${slot.slotID}?`)) return;
    try {
      const res = await api.delete(`/slots/${slot.slotID}`);
      console.log("Deleted slot:", res.data);
      alert("Slot deleted.");
      if (selectedSheet) await loadSlotsForSheet(selectedSheet);
    } catch (err) {
      console.error("Error deleting slot:", err);
      alert(
        "Error deleting slot: " +
          (err.response?.data?.error || err.message)
      );
    }
  }

  // ---------- GRADE STUDENT ----------
  async function gradeStudent(member) {
    if (!selectedSheet) {
      alert("No signup sheet selected.");
      return;
    }
    const gradeStr = window.prompt(
      `Enter grade for ${member.firstName} ${member.lastName} (0–999):`
    );
    if (gradeStr == null) return;

    const grade = Number(gradeStr);
    if (!Number.isFinite(grade) || grade < 0 || grade > 999) {
      alert("Invalid grade.");
      return;
    }

    const comment = window.prompt("Optional comment:") || "";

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

  // ---------- STYLES ----------
  const sectionStyle = {
    border: "1px solid #ddd",
    borderRadius: "8px",
    padding: "16px",
    margin: "8px",
    backgroundColor: "#f7f7f7",
    minHeight: "260px",
  };

  const buttonPrimary = {
    backgroundColor: "#1a73e8",
    color: "white",
    border: "none",
    borderRadius: "4px",
    padding: "6px 10px",
    cursor: "pointer",
    fontSize: "14px",
  };

  const buttonSmall = {
    ...buttonPrimary,
    padding: "4px 8px",
    fontSize: "12px",
    marginRight: "4px",
  };

  // =======================================================================
  //  RENDER – Three columns like Lab 3: sheets / slots / students
  // =======================================================================
  return (
    <div style={{ padding: "20px" }}>
      <h1>TA Dashboard</h1>
      <h3>
        Term {user?.termCode ?? "?"}, Section {user?.section ?? "?"}
      </h3>

      <div
        style={{
          display: "grid",
          gridTemplateColumns: "1.2fr 1fr 1fr",
          gap: "8px",
          alignItems: "flex-start",
        }}
      >
        {/* ----- COLUMN 1: SIGN-UP SHEETS ----- */}
        <section style={sectionStyle}>
          <h2>Sign-Up Sheets</h2>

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
            <label style={{ fontSize: "14px" }}>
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
            <label style={{ fontSize: "14px" }}>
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
            <button type="submit" style={buttonPrimary}>
              Create Sheet
            </button>
          </form>

          <h3 style={{ marginTop: "12px" }}>Existing Sheets</h3>
          {loadingSheets ? (
            <p>Loading…</p>
          ) : sheets.length === 0 ? (
            <p>No signup sheets for this course yet.</p>
          ) : (
            <table
              border="1"
              cellPadding="4"
              style={{ width: "100%", fontSize: "13px", background: "white" }}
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
                  <tr
                    key={s.signupSheetID}
                    style={{
                      backgroundColor:
                        selectedSheet &&
                        selectedSheet.signupSheetID === s.signupSheetID
                          ? "#e3f2fd"
                          : "white",
                    }}
                  >
                    <td>{s.signupSheetID}</td>
                    <td>{s.assignmentName}</td>
                    <td>{formatDateTime(s.notBefore)}</td>
                    <td>{formatDateTime(s.notAfter)}</td>
                    <td>
                      <button
                        style={buttonSmall}
                        type="button"
                        onClick={() => loadSlotsForSheet(s)}
                      >
                        Slots
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </section>

        {/* ----- COLUMN 2: SLOTS ----- */}
        <section style={sectionStyle}>
          <h2>Slots</h2>

          {selectedSheet ? (
            <>
              <p style={{ fontSize: "14px" }}>
                For <b>{selectedSheet.assignmentName}</b> (sheet{" "}
                {selectedSheet.signupSheetID})
              </p>

              <h3>Add Slots</h3>
              <form
                onSubmit={handleAddSlots}
                style={{ display: "flex", flexDirection: "column", gap: "6px" }}
              >
                <label style={{ fontSize: "14px" }}>
                  Start time:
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
                <button type="submit" style={buttonPrimary}>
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
                  style={{ width: "100%", fontSize: "13px", background: "white" }}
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
                      <tr
                        key={slot.slotID}
                        style={{
                          backgroundColor:
                            selectedSlot &&
                            selectedSlot.slotID === slot.slotID
                              ? "#e3f2fd"
                              : "white",
                        }}
                      >
                        <td>{slot.slotID}</td>
                        <td>{formatDateTime(slot.start)}</td>
                        <td>{slot.slotDuration}</td>
                        <td>{slot.maxMembers}</td>
                        <td>
                          <button
                            style={buttonSmall}
                            type="button"
                            onClick={() => loadMembersForSlot(slot)}
                          >
                            Students
                          </button>
                          <button
                            style={buttonSmall}
                            type="button"
                            onClick={() => startEditSlot(slot)}
                          >
                            Edit
                          </button>
                          <button
                            style={buttonSmall}
                            type="button"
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
                    <label style={{ fontSize: "14px" }}>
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
                    <button type="submit" style={buttonPrimary}>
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

        {/* ----- COLUMN 3: STUDENTS ----- */}
        <section style={sectionStyle}>
          <h2>Students in Slot</h2>
          {selectedSlot ? (
            <>
              <p style={{ fontSize: "14px" }}>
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
                  style={{ width: "100%", fontSize: "13px", background: "white" }}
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
                            style={buttonSmall}
                            type="button"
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
            <p>Select a slot in the middle column to see students and grade.</p>
          )}
        </section>
      </div>
    </div>
  );
}