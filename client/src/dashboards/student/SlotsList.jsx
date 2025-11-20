import { useEffect, useState } from "react";
import api from "../../api/http";
import { useAuth } from "../../auth/AuthContext";

export default function SlotsList({ sheet, goBack }) {
  const { user } = useAuth();
  const [slots, setSlots] = useState([]);
  const [loading, setLoading] = useState(true);

  async function loadSlots() {
    setLoading(true);
    try {
      const res = await api.get(
        `/signup-sheets/${sheet.signupSheetID}/slots`
      );
      setSlots(res.data.data || []);
    } catch (err) {
      console.error("Error loading slots:", err);
      setSlots([]);
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    loadSlots();
  }, [sheet.signupSheetID]);

  async function signup(slotID) {
    try {
      await api.post("/signup", {
        slotID,
        memberID: user.memberID,
      });
      alert("Signup successful!");
      await loadSlots();
    } catch (err) {
      const msg =
        err.response?.data?.error ||
        err.response?.data?.message ||
        err.message;
      alert("Error signing up: " + msg);
    }
  }

  return (
    <div>
      <button onClick={goBack} style={{ marginBottom: "10px" }}>
        &larr; Back to Sheets
      </button>

      <h3>
        Slots for: <b>{sheet.assignmentName}</b> (ID {sheet.signupSheetID})
      </h3>

      {loading ? (
        <p>Loading…</p>
      ) : slots.length === 0 ? (
        <p>No slots defined for this sheet.</p>
      ) : (
        <table
          border="1"
          cellPadding="8"
          style={{ width: "100%", borderCollapse: "collapse" }}
        >
          <thead style={{ backgroundColor: "#f2f2f2" }}>
            <tr>
              <th>Slot ID</th>
              <th>Start</th>
              <th>Duration (mins)</th>
              <th>Max Members</th>
              <th></th>
            </tr>
          </thead>
          <tbody>
            {slots.map((slot) => (
              <tr key={slot.slotID}>
                <td>{slot.slotID}</td>
                <td>{slot.start}</td>
                <td>{slot.slotDuration}</td>
                <td>{slot.maxMembers}</td>
                <td>
                  <button onClick={() => signup(slot.slotID)}>
                    Sign Up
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