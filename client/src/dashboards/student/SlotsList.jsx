import { useEffect, useState } from "react";
import api from "../../api/http";
import { useAuth } from "../../auth/AuthContext";

export default function SlotsList({ sheet, goBack }) {
  const { user } = useAuth();
  const [slots, setSlots] = useState([]);

  useEffect(() => {
    api.get(`/signup-sheets/${sheet.signupSheetID}/slots`)
      .then(res => setSlots(res.data.data))
      .catch(() => setSlots([]));
  }, [sheet]);

  async function signup(slotID) {
    try {
      await api.post("/signup", {
        slotID,
        memberID: user.memberID
      });

      alert("Signed up!");
      // Refresh slots
      const r = await api.get(`/signup-sheets/${sheet.signupSheetID}/slots`);
      setSlots(r.data.data);
    } catch (err) {
      alert("Error: " + err.response?.data?.message);
    }
  }

  async function leave(slotID) {
    try {
      await api.delete(`/slots/${slotID}/signups/${user.memberID}`);
      alert("Signup removed.");

      // Refresh
      const r = await api.get(`/signup-sheets/${sheet.signupSheetID}/slots`);
      setSlots(r.data.data);
    } catch (err) {
      alert("Error: " + err.response?.data?.message);
    }
  }

  return (
    <div>
      <button onClick={goBack}>← Back</button>
      <h2>{sheet.name}</h2>

      <table border="1" cellPadding="10">
        <thead>
          <tr>
            <th>Slot Name</th>
            <th>Capacity</th>
            <th>Filled</th>
            <th></th>
          </tr>
        </thead>
        <tbody>
          {slots.map(slot => {
            const signedIn = slot.signups?.some(s => s.memberID == user.memberID);
            const isFull = slot.signups?.length >= slot.capacity;

            return (
              <tr key={slot.slotID}>
                <td>{slot.name}</td>
                <td>{slot.capacity}</td>
                <td>{slot.signups?.length || 0}</td>
                <td>
                  {!signedIn && !isFull && (
                    <button onClick={() => signup(slot.slotID)}>
                      Sign Up
                    </button>
                  )}

                  {signedIn && (
                    <button onClick={() => leave(slot.slotID)}>
                      Leave Slot
                    </button>
                  )}

                  {isFull && !signedIn && <span>Full</span>}
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>

      {slots.length === 0 && <p>No slots found.</p>}
    </div>
  );
}