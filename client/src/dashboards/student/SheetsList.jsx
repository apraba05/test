import { useEffect, useState } from "react";
import api from "../../api/http";
import SlotsList from "./SlotsList";
import { useAuth } from "../../auth/AuthContext";

export default function SheetsList() {
  const { user } = useAuth();

  const [sheets, setSheets] = useState([]);
  const [selected, setSelected] = useState(null);

  useEffect(() => {
    // Load sheets for the student's course + section
    api.get(`/signup-sheets/${user.termCode}/${user.section}`)
      .then(res => setSheets(res.data.data))
      .catch(() => setSheets([]));
  }, []);

  if (selected) {
    return (
      <SlotsList
        sheet={selected}
        goBack={() => setSelected(null)}
      />
    );
  }

  return (
    <div>
      <h2>Available Signup Sheets</h2>

      <table border="1" cellPadding="10">
        <thead>
          <tr>
            <th>Sheet Name</th>
            <th>Start</th>
            <th>End</th>
            <th></th>
          </tr>
        </thead>
        <tbody>
          {sheets.map(s => (
            <tr key={s.signupSheetID}>
              <td>{s.name}</td>
              <td>{s.startDate}</td>
              <td>{s.endDate}</td>
              <td>
                <button onClick={() => setSelected(s)}>
                  View Slots
                </button>
              </td>
            </tr>
          ))}
        </tbody>
      </table>

      {sheets.length === 0 && <p>No signup sheets available.</p>}
    </div>
  );
}