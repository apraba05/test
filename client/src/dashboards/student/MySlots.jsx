import { useEffect, useState } from "react";
import api from "../../api/http";
import { useAuth } from "../../auth/AuthContext";

export default function MySlots() {
  const { user } = useAuth();
  const [slots, setSlots] = useState([]);

  useEffect(() => {
    api.get(`/members/${user.memberID}/slots`)
      .then(res => setSlots(res.data.data))
      .catch(() => setSlots([]));
  }, []);

  return (
    <div>
      <h2>My Slots</h2>

      <table border="1" cellPadding="10">
        <thead>
          <tr>
            <th>Slot Name</th>
            <th>Date</th>
            <th>Sheet</th>
          </tr>
        </thead>
        <tbody>
          {slots.map(s => (
            <tr key={s.slotID}>
              <td>{s.name}</td>
              <td>{s.date}</td>
              <td>{s.sheetName}</td>
            </tr>
          ))}
        </tbody>
      </table>

      {slots.length === 0 && <p>You are not signed up for any slots.</p>}
    </div>
  );
}