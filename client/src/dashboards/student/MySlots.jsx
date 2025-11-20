import { useEffect, useState } from "react";
import api from "../../api/http";
import { useAuth } from "../../auth/AuthContext";

export default function MySlots() {
  const { user } = useAuth();
  const [slots, setSlots] = useState([]);
  const [loading, setLoading] = useState(true);

  async function loadMySlots() {
    if (!user?.memberID) return;

    setLoading(true);
    try {
      const res = await api.get(`/members/${user.memberID}/slots`);
      setSlots(res.data.data || []);
    } catch (err) {
      console.error("Error loading my slots:", err);
      setSlots([]);
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    loadMySlots();
  }, [user?.memberID]);

  async function cancelSignup(slotID) {
    if (!window.confirm("Are you sure you want to cancel this signup?")) {
      return;
    }

    try {
      // Use the self-cancel route: enforces 2h cutoff in backend
      await api.delete(`/slots/${slotID}/signups/${user.memberID}`);
      alert("Signup cancelled.");
      await loadMySlots();
    } catch (err) {
      const msg =
        err.response?.data?.error ||
        err.response?.data?.message ||
        err.message;
      alert("Error cancelling signup: " + msg);
    }
  }

  return (
    <div>
      <h2>My Slots</h2>

      {loading ? (
        <p>Loading…</p>
      ) : slots.length === 0 ? (
        <p>You are not signed up for any slots.</p>
      ) : (
        <table
          border="1"
          cellPadding="8"
          style={{ width: "100%", borderCollapse: "collapse" }}
        >
          <thead style={{ backgroundColor: "#f2f2f2" }}>
            <tr>
              <th>Slot ID</th>
              <th>Signup Sheet ID</th>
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
                <td>{slot.signupSheetID}</td>
                <td>{slot.start}</td>
                <td>{slot.slotDuration}</td>
                <td>{slot.maxMembers}</td>
                <td>
                  <button onClick={() => cancelSignup(slot.slotID)}>
                    Cancel Signup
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