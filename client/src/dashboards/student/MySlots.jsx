import { useEffect, useState } from "react";
import api from "../../api/http";
import { useAuth } from "../../auth/AuthContext";

export default function MySlots() {
  const { user } = useAuth();
  const [mySlots, setMySlots] = useState([]);
  const [loading, setLoading] = useState(true);

  // --------------------------
  // Load all slots student is signed up for
  // --------------------------
  async function loadMySlots() {
    if (!user?.memberID) return;

    setLoading(true);
    try {
      const res = await api.get(`/members/${user.memberID}/slots`);
      console.log("Loaded my slots:", res.data);
      setMySlots(res.data.data || []);
    } catch (err) {
      console.error("Error loading student slots:", err);
      setMySlots([]);
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    loadMySlots();
  }, [user?.memberID]);

  // --------------------------
  // Cancel Signup
  // --------------------------
  async function cancelSignup(slotID) {
    if (!window.confirm("Are you sure you want to cancel this signup?")) return;

    try {
      await api.delete(`/slots/${slotID}/signup`, {
        data: { memberID: user.memberID },
      });
      alert("Signup cancelled.");
      await loadMySlots();
    } catch (err) {
      console.error("Error cancelling signup:", err);
      alert(
        "Error cancelling signup: " +
          (err.response?.data?.error || err.message)
      );
    }
  }

  // --------------------------
  // UI Render
  // --------------------------

  return (
    <div>
      <h2>My Slots</h2>

      {loading ? (
        <p>Loading…</p>
      ) : mySlots.length === 0 ? (
        <p>You are not signed up for any slots.</p>
      ) : (
        <table
          border="1"
          cellPadding="5"
          style={{
            width: "100%",
            borderCollapse: "collapse",
            marginTop: "10px",
          }}
        >
          <thead style={{ backgroundColor: "#f2f2f2" }}>
            <tr>
              <th>Slot ID</th>
              <th>Sheet ID</th>
              <th>Start Time</th>
              <th>Duration</th>
              <th></th>
            </tr>
          </thead>

          <tbody>
            {mySlots.map((slot) => (
              <tr key={slot.slotID}>
                <td>{slot.slotID}</td>
                <td>{slot.signupSheetID}</td>
                <td>{slot.start}</td>
                <td>{slot.slotDuration} mins</td>
                <td>
                  <button
                    style={{
                      padding: "4px 8px",
                      backgroundColor: "#d9534f",
                      color: "white",
                      border: "1px solid #d9534f",
                      borderRadius: "4px",
                      cursor: "pointer",
                    }}
                    onClick={() => cancelSignup(slot.slotID)}
                  >
                    Cancel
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