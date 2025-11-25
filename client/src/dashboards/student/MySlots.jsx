import { useEffect, useState } from "react";
import api from "../../api/http";
import { useAuth } from "../../auth/AuthContext";

export default function MySlots() {
  const { user } = useAuth();
  const [slots, setSlots] = useState([]);

  useEffect(() => {
    api
      .get(`/members/${user.memberID}/slots`)
      .then((res) => setSlots(res.data.data || []))
      .catch(() => setSlots([]));
  }, [user.memberID]);

  return (
    <div>
      <h2>My Slots</h2>

      {slots.length === 0 && (
        <p>You are not signed up for any slots.</p>
      )}

      {slots.length > 0 && (
        <table border="1" cellPadding="8">
          <thead>
            <tr>
              <th>Slot ID</th>
              <th>When</th>
              <th>Signup Sheet</th>
            </tr>
          </thead>
          <tbody>
            {slots.map((s) => (
              <tr key={s.slotID}>
                <td>{s.slotID}</td>
                <td>{s.date}</td>
                <td>{s.sheetName || s.name}</td>
              </tr>
            ))}
          </tbody>
        </table>
      )}
    </div>
  );
}