// client/src/ta/TADashboard.jsx
import { useEffect, useMemo, useState } from "react";
import api from "../../api/http.js";
import { useAuth } from "../../auth/AuthContext";
import CourseManager from "./CourseManager.jsx";
import { useNavigate } from "react-router-dom";




// Simple date/time formatting
function formatDateTime(value) {
  if (!value) return "";
  const d = new Date(value);
  if (isNaN(d.getTime())) return value;
  return d.toLocaleString();
}

function formatShortDate(value) {
  if (!value) return "";
  const d = new Date(value);
  if (isNaN(d.getTime())) return value;
  return d.toLocaleString(undefined, {
    month: "short",
    day: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
}

// Find "current" slot based on time (within slot, else nearest upcoming, else last)
function pickCurrentSlot(slots) {
  if (!Array.isArray(slots) || slots.length === 0) return null;
  const enriched = slots
    .map((s) => {
      const startMs = new Date(s.start).getTime();
      if (isNaN(startMs)) return null;
      const endMs = startMs + Number(s.slotDuration || 0) * 60000;
      return { ...s, startMs, endMs };
    })
    .filter(Boolean)
    .sort((a, b) => a.startMs - b.startMs);

  if (enriched.length === 0) return null;
  const now = Date.now();

  // inside some slot
  const within = enriched.filter((s) => s.startMs <= now && now <= s.endMs);
  if (within.length > 0) return within[0];

  // upcoming
  const upcoming = enriched.filter((s) => s.startMs > now);
  if (upcoming.length > 0) return upcoming[0];

  // otherwise last slot
  return enriched[enriched.length - 1];
}

// ==================================================================
// TA DASHBOARD
// ==================================================================
// The main dashboard for Teaching Assistants.
// Features:
// 1. Course Selection: View and select courses where the user is a TA.
// 2. Signup Sheets: Create and manage signup sheets for assignments.
// 3. Slots: Define time slots for students to sign up.
// 4. Grading: Enter and manage grades for students in specific slots.
export default function TADashboard() {
  const { logout } = useAuth();
  const navigate = useNavigate();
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

  // ---------- SLOT MEMBERS / GRADING ----------
  const [selectedSlot, setSelectedSlot] = useState(null);
  const [slotMembers, setSlotMembers] = useState([]);
  const [loadingMembers, setLoadingMembers] = useState(false);

  // grading mode
  const [gradingMode, setGradingMode] = useState(false);
  const [gradesByMember, setGradesByMember] = useState({});
  const [gradeModal, setGradeModal] = useState({
    open: false,
    member: null,
    existingGrade: null,
    baseMark: "",
    bonus: "",
    penalty: "",
    finalMark: "",
    comment: "",
  });
  const [auditModal, setAuditModal] = useState({
    open: false,
    member: null,
    grade: null,
  });

  // cache of all members (for TA name in audit log)
  const [membersIndex, setMembersIndex] = useState({});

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

  const dangerButtonStyle = {
    ...smallButtonStyle,
    backgroundColor: "#c62828",
    borderColor: "#c62828",
  };

  // =====================================================================
  //  LOAD TA COURSES
  // =====================================================================
  async function loadMyCourses() {
    setLoadingCourses(true);
    try {
      const res = await api.get("/my-courses");
      const rows = res.data?.data ?? [];
      const list = Array.isArray(rows) ? rows : [];

      setTaCourses(list);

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


  function handleLogout() {
    logout();
    navigate("/login");
  }

  useEffect(() => {
    if (user?.memberID) {
      loadMyCourses();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [user?.memberID]);

  // =====================================================================
  //  MEMBERS INDEX (for TA names in audit)
  // =====================================================================
  async function loadMembersIndex() {
    try {
      const res = await api.get("/members");
      const rows = res.data?.data ?? res.data ?? [];
      const idx = {};
      (Array.isArray(rows) ? rows : []).forEach((m) => {
        idx[String(m.memberID)] = m;
      });
      setMembersIndex(idx);
    } catch (err) {
      console.error("Error loading members index:", err);
    }
  }

  useEffect(() => {
    // Only load once we are on TA dashboard
    loadMembersIndex();
  }, []);

  function getMemberNameById(id) {
    const m = membersIndex[String(id)];
    if (!m) return id || "";
    return `${m.firstName || ""} ${m.lastName || ""}`.trim() || id;
  }

  // =====================================================================
  //  LOAD SIGN-UP SHEETS FOR ACTIVE COURSE
  // =====================================================================
  async function loadSheetsForActiveCourse(course = activeCourse) {
    setSelectedSheet(null);
    setSlots([]);
    setSelectedSlot(null);
    setSlotMembers([]);
    setGradesByMember({});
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

      await api.post("/signup-sheets", body);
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
    setGradesByMember({});
    setLoadingSlots(true);

    try {
      const res = await api.get(
        `/signup-sheets/${sheet.signupSheetID}/slots`
      );
      const rows = res.data?.data ?? res.data ?? [];
      const sorted = (Array.isArray(rows) ? rows : []).slice().sort((a, b) => {
        const aT = new Date(a.start).getTime();
        const bT = new Date(b.start).getTime();
        return aT - bT;
      });
      setSlots(sorted);
    } catch (err) {
      console.error("Error loading slots:", err);
      setSlots([]);
    } finally {
      setLoadingSlots(false);
    }
  }

  // For grading mode: compute "current slot" when slots change
  const currentSlotFromTime = useMemo(
    () => pickCurrentSlot(slots),
    [slots]
  );

  useEffect(() => {
    if (gradingMode && currentSlotFromTime) {
      setSelectedSlot(currentSlotFromTime);
      loadMembersForSlot(currentSlotFromTime, { keepGrading: true });
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [gradingMode, currentSlotFromTime]);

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
      alert(
        "Slot start must be between the signup sheet's Start and End time."
      );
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
  //  LOAD MEMBERS FOR SELECTED SLOT + GRADES FOR SHEET
  // =====================================================================
  async function loadGradesForSheet(sheet) {
    if (!sheet) return;
    try {
      const res = await api.get(
        `/grades?signupSheetID=${sheet.signupSheetID}`
      );
      const rows = res.data?.data ?? res.data ?? [];
      const map = {};
      (Array.isArray(rows) ? rows : []).forEach((g) => {
        map[String(g.memberID)] = g;
      });
      setGradesByMember(map);
    } catch (err) {
      console.error("Error loading grades for sheet:", err);
      setGradesByMember({});
    }
  }

  async function loadMembersForSlot(slot, options = {}) {
    setSelectedSlot(slot);
    setLoadingMembers(true);
    setSlotMembers([]);

    try {
      const res = await api.get(`/slots/${slot.slotID}/members`);
      const rows = res.data?.data ?? res.data ?? [];
      setSlotMembers(Array.isArray(rows) ? rows : []);

      // Also refresh grades for current sheet
      if (selectedSheet) {
        await loadGradesForSheet(selectedSheet);
      }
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

      setEditSlot({
        slotID: null,
        start: "",
        slotDuration: "",
        maxMembers: "",
      });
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
  //  DELETE SIGNUP SHEET (blocked by slots/signups via backend)
  // =====================================================================
  async function deleteSheet(sheet) {
    if (
      !window.confirm(
        `Delete signup sheet "${sheet.assignmentName}" (ID ${sheet.signupSheetID})?`
      )
    )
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
  //  GRADING MODE HELPERS
  // =====================================================================
  function openGradeModal(member) {
    if (!selectedSheet) {
      alert("No signup sheet selected.");
      return;
    }
    const existing = gradesByMember[String(member.memberID)] || null;

    const base = existing?.baseMark ?? existing?.grade ?? 0;
    const bonus = existing?.bonus ?? 0;
    const penalty = existing?.penalty ?? 0;
    const finalMark =
      existing?.grade ??
      Math.max(
        0,
        Number(base || 0) + Number(bonus || 0) - Number(penalty || 0)
      );

    setGradeModal({
      open: true,
      member,
      existingGrade: existing,
      baseMark: base === null ? "" : String(base),
      bonus: bonus === null ? "" : String(bonus),
      penalty: penalty === null ? "" : String(penalty),
      finalMark: String(finalMark),
      comment: "",
    });
  }

  function closeGradeModal() {
    setGradeModal((g) => ({ ...g, open: false }));
  }

  async function saveGradeFromModal() {
    if (!selectedSheet || !gradeModal.member) return;

    const isEditing = !!gradeModal.existingGrade;

    const base = gradeModal.baseMark === "" ? 0 : Number(gradeModal.baseMark);
    const bonus = gradeModal.bonus === "" ? 0 : Number(gradeModal.bonus);
    const penalty =
      gradeModal.penalty === "" ? 0 : Number(gradeModal.penalty);

    if (
      !Number.isFinite(base) ||
      !Number.isFinite(bonus) ||
      !Number.isFinite(penalty)
    ) {
      alert("Base, bonus, and penalty must be numbers.");
      return;
    }

    let finalMark =
      gradeModal.finalMark === ""
        ? base + bonus - penalty
        : Number(gradeModal.finalMark);

    if (!Number.isFinite(finalMark)) {
      alert("Final mark must be a number.");
      return;
    }

    if (finalMark < 0 || finalMark > 999) {
      alert("Final mark must be between 0 and 999.");
      return;
    }

    const comment = gradeModal.comment.trim();

    // REQUIREMENT: when modifying existing grade, comment is required.
    if (isEditing && !comment) {
      alert(
        "A comment is required when modifying an existing grade. " +
        "The form stays open so you can add it."
      );
      return;
    }

    const body = {
      memberID: gradeModal.member.memberID,
      signupSheetID: selectedSheet.signupSheetID,
      baseMark: base,
      bonus,
      penalty,
      grade: finalMark,
      comment,
    };

    try {
      await api.post("/grades", body);
      alert("Grade saved.");

      // refresh grades for this sheet & keep modal open/closed?
      await loadGradesForSheet(selectedSheet);
      closeGradeModal();
    } catch (err) {
      console.error("Error saving grade:", err);
      alert(
        "Error saving grade: " +
        (err.response?.data?.error || err.message)
      );
    }
  }

  function openAuditModal(member) {
    if (!selectedSheet) return;
    const grade = gradesByMember[String(member.memberID)] || null;
    if (!grade) {
      alert("This student has no grade yet for this sheet.");
      return;
    }
    setAuditModal({
      open: true,
      member,
      grade,
    });
  }

  function closeAuditModal() {
    setAuditModal((a) => ({ ...a, open: false }));
  }

  // slot navigation in grading mode
  function goToAdjacentSlot(direction) {
    if (!selectedSheet || slots.length === 0) return;
    if (!selectedSlot) {
      const cur = currentSlotFromTime;
      if (cur) {
        setSelectedSlot(cur);
        loadMembersForSlot(cur, { keepGrading: true });
      }
      return;
    }

    const sorted = slots.slice().sort((a, b) => {
      const aT = new Date(a.start).getTime();
      const bT = new Date(b.start).getTime();
      return aT - bT;
    });

    const idx = sorted.findIndex(
      (s) => s.slotID === selectedSlot.slotID
    );
    if (idx === -1) return;

    let nextIdx = idx + direction;
    if (nextIdx < 0 || nextIdx >= sorted.length) {
      return; // stop at ends (no wrap)
    }
    const nextSlot = sorted[nextIdx];
    setSelectedSlot(nextSlot);
    loadMembersForSlot(nextSlot, { keepGrading: true });
  }

  // =====================================================================
  //  RENDER
  // =====================================================================
  return (
    <div style={{ padding: "20px" }}>
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start", marginBottom: "20px" }}>
        <div>
          <h1>TA Dashboard</h1>
          <p>
            Logged in as <b>{user?.firstName} {user?.lastName}</b> ({user?.role})
          </p>
        </div>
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

      {/* ---------- ACTIVE COURSE SELECTOR ---------- */}
      <section style={{ ...sectionStyle, marginTop: "20px" }}>
        <h2>Active Course</h2>
        {loadingCourses ? (
          <p>Loading your courses…</p>
        ) : taCourses.length === 0 ? (
          <p>No courses where you are a TA yet.</p>
        ) : (
          <>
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

        <div style={{ marginTop: "10px" }}>
          <label style={{ display: "inline-flex", alignItems: "center", gap: 8 }}>
            <input
              type="checkbox"
              checked={gradingMode}
              onChange={(e) => setGradingMode(e.target.checked)}
            />
            <span>
              Grading mode (enables current slot, previous/next slot, and full
              marks UI)
            </span>
          </label>
        </div>
      </section>

      {/* ---------- MAIN GRID ---------- */}
      <div
        style={{
          display: "grid",
          gridTemplateColumns: "1.1fr 1fr 1.2fr",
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
                    setNewSheet({
                      ...newSheet,
                      assignmentName: e.target.value,
                    })
                  }
                  required
                />
                <label>
                  Start (notBefore):
                  <input
                    type="datetime-local"
                    value={newSheet.notBefore}
                    onChange={(e) =>
                      setNewSheet({
                        ...newSheet,
                        notBefore: e.target.value,
                      })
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
                      setNewSheet({
                        ...newSheet,
                        notAfter: e.target.value,
                      })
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
                        style={dangerButtonStyle}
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
                    setAddSlot({
                      ...addSlot,
                      maxMembers: e.target.value,
                    })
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
                <>
                  {gradingMode && currentSlotFromTime && (
                    <p style={{ fontSize: "13px", marginBottom: "6px" }}>
                      Current slot based on time:{" "}
                      <b>{currentSlotFromTime.slotID}</b> (
                      {formatShortDate(currentSlotFromTime.start)})
                    </p>
                  )}
                  <table
                    border="1"
                    cellPadding="4"
                    style={{ width: "100%", fontSize: "13px" }}
                  >
                    <thead>
                      <tr>
                        <th>#</th>
                        <th>ID</th>
                        <th>Start</th>
                        <th>Duration</th>
                        <th>Max</th>
                        <th></th>
                      </tr>
                    </thead>
                    <tbody>
                      {slots.map((slot, idx) => (
                        <tr
                          key={slot.slotID}
                          style={
                            selectedSlot &&
                              selectedSlot.slotID === slot.slotID
                              ? { backgroundColor: "#e3f2fd" }
                              : undefined
                          }
                        >
                          <td>{idx + 1}</td>
                          <td>{slot.slotID}</td>
                          <td>{formatShortDate(slot.start)}</td>
                          <td>{slot.slotDuration}</td>
                          <td>{slot.maxMembers}</td>
                          <td>
                            <button
                              style={smallButtonStyle}
                              onClick={() => loadMembersForSlot(slot)}
                            >
                              Students
                            </button>
                            {!gradingMode && (
                              <>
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
                              </>
                            )}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </>
              )}

              {editSlot.slotID && !gradingMode && (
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
                          setEditSlot({
                            ...editSlot,
                            start: e.target.value,
                          })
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
          <h2>{gradingMode ? "Grading View" : "Students in Slot"}</h2>
          {selectedSheet && gradingMode && (
            <p style={{ fontSize: "13px", marginBottom: "8px" }}>
              Assignment: <b>{selectedSheet.assignmentName}</b> (sheet{" "}
              {selectedSheet.signupSheetID})
            </p>
          )}
          {selectedSlot ? (
            <>
              <p>
                Slot <b>{selectedSlot.slotID}</b> starting at{" "}
                {formatDateTime(selectedSlot.start)}
              </p>

              {gradingMode && (
                <div style={{ marginBottom: "10px" }}>
                  <button
                    style={{ ...smallButtonStyle, marginRight: 6 }}
                    type="button"
                    onClick={() => goToAdjacentSlot(-1)}
                  >
                    ⬅ Previous Slot
                  </button>
                  <button
                    style={smallButtonStyle}
                    type="button"
                    onClick={() => goToAdjacentSlot(1)}
                  >
                    Next Slot ➜
                  </button>
                </div>
              )}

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
                      {gradingMode && <th>Mark</th>}
                      <th></th>
                    </tr>
                  </thead>
                  <tbody>
                    {slotMembers.map((m) => {
                      const g = gradesByMember[String(m.memberID)];
                      return (
                        <tr key={m.memberID}>
                          <td>
                            {m.firstName} {m.lastName}
                          </td>
                          <td>{m.memberID}</td>
                          {gradingMode && (
                            <td>
                              {g ? (
                                <>
                                  <b>{g.grade}</b>
                                  {g.baseMark != null && (
                                    <span style={{ fontSize: "11px" }}>
                                      {" "}
                                      (base {g.baseMark}, +{g.bonus || 0},{" "}
                                      -{g.penalty || 0})
                                    </span>
                                  )}
                                </>
                              ) : (
                                <span style={{ fontSize: "11px" }}>
                                  (no mark)
                                </span>
                              )}
                            </td>
                          )}
                          <td>
                            {gradingMode ? (
                              <>
                                <button
                                  style={smallButtonStyle}
                                  type="button"
                                  onClick={() => openGradeModal(m)}
                                >
                                  {gradesByMember[String(m.memberID)]
                                    ? "Edit Grade"
                                    : "Grade"}
                                </button>
                                <button
                                  style={smallButtonStyle}
                                  type="button"
                                  onClick={() => openAuditModal(m)}
                                >
                                  Audit
                                </button>
                              </>
                            ) : (
                              <span style={{ fontSize: "12px" }}>
                                Enable grading mode to mark students.
                              </span>
                            )}
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              )}
            </>
          ) : (
            <p>
              Select a slot in the middle column to see the enrolled students
              {gradingMode && " and grade them using the full marks UI."}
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

      {/* ============ GRADE MODAL ============ */}
      {gradeModal.open && (
        <div
          style={{
            position: "fixed",
            inset: 0,
            backgroundColor: "rgba(0,0,0,0.4)",
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            zIndex: 1000,
          }}
        >
          <div
            style={{
              background: "white",
              padding: 20,
              borderRadius: 8,
              width: 420,
              maxHeight: "80vh",
              overflowY: "auto",
            }}
          >
            <h3>
              Grade{" "}
              {gradeModal.member &&
                `${gradeModal.member.firstName} ${gradeModal.member.lastName}`}{" "}
              for {selectedSheet?.assignmentName}
            </h3>
            {gradeModal.existingGrade && (
              <p style={{ fontSize: "12px", marginBottom: 8 }}>
                Existing final mark:{" "}
                <b>{gradeModal.existingGrade.grade}</b> (last updated{" "}
                {formatDateTime(gradeModal.existingGrade.lastUpdatedAt)} by{" "}
                {getMemberNameById(
                  gradeModal.existingGrade.lastUpdatedBy || ""
                )}
                )
              </p>
            )}
            <div
              style={{
                display: "grid",
                gridTemplateColumns: "1fr 1fr",
                gap: 8,
                marginBottom: 8,
              }}
            >
              <label style={{ fontSize: "13px" }}>
                Base Mark:
                <input
                  type="number"
                  value={gradeModal.baseMark}
                  onChange={(e) =>
                    setGradeModal((g) => ({
                      ...g,
                      baseMark: e.target.value,
                    }))
                  }
                  style={{ width: "100%" }}
                />
              </label>
              <label style={{ fontSize: "13px" }}>
                Bonus:
                <input
                  type="number"
                  value={gradeModal.bonus}
                  onChange={(e) =>
                    setGradeModal((g) => ({
                      ...g,
                      bonus: e.target.value,
                    }))
                  }
                  style={{ width: "100%" }}
                />
              </label>
              <label style={{ fontSize: "13px" }}>
                Penalty:
                <input
                  type="number"
                  value={gradeModal.penalty}
                  onChange={(e) =>
                    setGradeModal((g) => ({
                      ...g,
                      penalty: e.target.value,
                    }))
                  }
                  style={{ width: "100%" }}
                />
              </label>
              <label style={{ fontSize: "13px" }}>
                Final Mark:
                <input
                  type="number"
                  value={gradeModal.finalMark}
                  onChange={(e) =>
                    setGradeModal((g) => ({
                      ...g,
                      finalMark: e.target.value,
                    }))
                  }
                  style={{ width: "100%" }}
                />
              </label>
            </div>

            {/* COMMENT HISTORY */}
            {gradeModal.existingGrade &&
              gradeModal.existingGrade.comments &&
              gradeModal.existingGrade.comments.length > 0 && (
                <div
                  style={{
                    marginBottom: 10,
                    padding: 8,
                    backgroundColor: "#f0f0f0",
                    borderRadius: 4,
                    fontSize: "12px",
                  }}
                >
                  <strong>Previous Comments:</strong>
                  <ul style={{ paddingLeft: 20, margin: "4px 0" }}>
                    {gradeModal.existingGrade.comments.map((c, i) => (
                      <li key={i}>
                        "{c.text}" —{" "}
                        <span style={{ color: "#555" }}>
                          {getMemberNameById(c.by)} at {formatDateTime(c.at)}
                        </span>
                      </li>
                    ))}
                  </ul>
                </div>
              )}

            <label style={{ fontSize: "13px", display: "block" }}>
              New Comment{" "}
              {gradeModal.existingGrade
                ? "(required to save changes)"
                : "(optional)"}
              :
              <textarea
                rows={3}
                style={{ width: "100%", marginTop: 4 }}
                value={gradeModal.comment}
                onChange={(e) =>
                  setGradeModal((g) => ({ ...g, comment: e.target.value }))
                }
              />
            </label>

            {gradeModal.existingGrade &&
              Array.isArray(gradeModal.existingGrade.comments) &&
              gradeModal.existingGrade.comments.length > 0 && (
                <div
                  style={{
                    marginTop: 10,
                    padding: 8,
                    backgroundColor: "#f1f1f1",
                    borderRadius: 4,
                    fontSize: "12px",
                  }}
                >
                  <b>Previous comments (audit):</b>
                  <ul style={{ paddingLeft: 18, marginTop: 4 }}>
                    {gradeModal.existingGrade.comments.map((c, idx) => (
                      <li key={idx}>
                        [{formatDateTime(c.ts)}]{" "}
                        <b>{getMemberNameById(c.by || "")}:</b>{" "}
                        {c.text}
                      </li>
                    ))}
                  </ul>
                </div>
              )}

            <div
              style={{
                marginTop: 12,
                display: "flex",
                justifyContent: "flex-end",
                gap: 8,
              }}
            >
              <button
                type="button"
                style={smallButtonStyle}
                onClick={closeGradeModal}
              >
                Cancel
              </button>
              <button
                type="button"
                style={smallButtonStyle}
                onClick={saveGradeFromModal}
              >
                Save Grade
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ============ AUDIT MODAL ============ */}
      {auditModal.open && auditModal.grade && (
        <div
          style={{
            position: "fixed",
            inset: 0,
            backgroundColor: "rgba(0,0,0,0.4)",
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            zIndex: 1000,
          }}
        >
          <div
            style={{
              background: "white",
              padding: 20,
              borderRadius: 8,
              width: 420,
              maxHeight: "80vh",
              overflowY: "auto",
            }}
          >
            <h3>
              Audit for{" "}
              {auditModal.member &&
                `${auditModal.member.firstName} ${auditModal.member.lastName}`}{" "}
              — {selectedSheet?.assignmentName}
            </h3>
            <p style={{ fontSize: "13px" }}>
              Current final mark: <b>{auditModal.grade.grade}</b>
            </p>
            <p style={{ fontSize: "13px" }}>
              Last updated: {formatDateTime(auditModal.grade.lastUpdatedAt)} by{" "}
              {getMemberNameById(auditModal.grade.lastUpdatedBy || "")}
            </p>

            {Array.isArray(auditModal.grade.comments) &&
              auditModal.grade.comments.length > 0 ? (
              <div
                style={{
                  marginTop: 10,
                  padding: 8,
                  backgroundColor: "#f1f1f1",
                  borderRadius: 4,
                  fontSize: "12px",
                }}
              >
                <b>Comments timeline:</b>
                <ul style={{ paddingLeft: 18, marginTop: 4 }}>
                  {auditModal.grade.comments.map((c, idx) => (
                    <li key={idx}>
                      [{formatDateTime(c.ts)}]{" "}
                      <b>{getMemberNameById(c.by || "")}:</b>{" "}
                      {c.text}
                    </li>
                  ))}
                </ul>
              </div>
            ) : (
              <p style={{ fontSize: "12px", marginTop: 10 }}>
                No comments recorded yet.
              </p>
            )}

            <div
              style={{
                marginTop: 12,
                display: "flex",
                justifyContent: "flex-end",
              }}
            >
              <button
                type="button"
                style={smallButtonStyle}
                onClick={closeAuditModal}
              >
                Close
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
