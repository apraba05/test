import { useEffect, useState } from "react";
import api from "../../api/http";
import { useAuth } from "../../auth/AuthContext";

export default function SlotsList({ sheet, goBack }) {
  const { user } = useAuth();
  const [slots, setSlots] = useState([]);
  const [mySlotIds, setMySlotIds] = useState([]);
  const [loading, setLoading] = useState(false);

  async function loadData() {
    if (!sheet || !user?.memberID) return;

    setLoading(true);
    try {
      const [slotsRes, mySlotsRes] = await Promise.all([
        api.get(`/signup-sheets/${sheet.signupSheetID}/slots`),
        api.get(`/members/${user.memberID}/slots`),
      ]);

      const slotRows = slotsRes.data.data || [];
      const mySlots = mySlotsRes.data.data || [];

      setSlots(slotRows);
      setMySlotIds(mySlots.map((s) => s.slotID));
    } catch (err) {
      console.error("Error loading slots:", err);
      setSlots([]);
      setMySlotIds([]);
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    loadData();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [sheet, user?.memberID]);

  async function signup(slotID) {
    try {
      await api.post("/signup", {
        slotID,
        memberID: user.memberID,
      });
      alert("Signed up!");
      await loadData();
    } catch (err) {
      console.error("Signup error:", err);
      alert(
        "Error: " + (err.response?.data?.error || err.message)
      );
    }
  }

  async function leave(slotID) {
    try {
      await api.delete(`/slots/${slotID}/signups/${user.memberID}`);
      alert("Signup removed.");
      await loadData();
    } catch (err) {
      console.error("Leave slot error:", err);
      alert(
        "Error: " + (err.response?.data?.error || err.message)
      );
    }
  }

  return (
    <div>
      <button onClick={goBack}>← Back to Sheets</button>
      <h2>
        Slots for <em>{sheet.assignmentName}</em>
      </h2>

      {loading && <p>Loading…</p>}

      {!loading && slots.length === 0 && (
        <p>No slots defined for this sheet yet.</p>
      )}

      {slots.length > 0 && (
        <table border="1" cellPadding="8">
          <thead>
            <tr>
              <th>ID</th>
              <th>Start</th>
              <th>Duration (mins)</th>
              <th>Max Members</th>
              <th>Actions</th>
            </tr>
          </thead>
          <tbody>
            {slots.map((slot) => {
              const signedIn = mySlotIds.includes(slot.slotID);

              return (
                <tr key={slot.slotID}>
                  <td>{slot.slotID}</td>
                  <td>{slot.start}</td>
                  <td>{slot.slotDuration}</td>
                  <td>{slot.maxMembers}</td>
                  <td>
                    {!signedIn && (
                      <button onClick={() => signup(slot.slotID)}>
                        Sign Up
                      </button>
                    )}

                    {signedIn && (
                      <button onClick={() => leave(slot.slotID)}>
                        Leave Slot
                      </button>
                    )}
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      )}
    </div>
  );
}