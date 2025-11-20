import { useEffect, useState } from "react";
import api from "../../api/http";
import SlotsList from "./SlotsList";
import { useAuth } from "../../auth/AuthContext";

export default function SheetsList() {
  const { user } = useAuth();

  const [sheets, setSheets] = useState([]);
  const [selected, setSelected] = useState(null);
  const [loading, setLoading] = useState(true);

  async function loadSheets() {
    if (!user?.termCode || !user?.section) {
      setSheets([]);
      setLoading(false);
      return;
    }

    setLoading(true);
    try {
      const res = await api.get(
        `/signup-sheets/${user.termCode}/${user.section}`
      );
      setSheets(res.data.data || []);
    } catch (err) {
      console.error("Error loading signup sheets:", err);
      setSheets([]);
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    loadSheets();
  }, [user?.termCode, user?.section]);

  // If a sheet is selected, show its slots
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

      {loading ? (
        <p>Loading…</p>
      ) : sheets.length === 0 ? (
        <p>No signup sheets available.</p>
      ) : (
        <table
          border="1"
          cellPadding="8"
          style={{ width: "100%", borderCollapse: "collapse" }}
        >
          <thead style={{ backgroundColor: "#f2f2f2" }}>
            <tr>
              <th>Assignment</th>
              <th>Start (notBefore)</th>
              <th>End (notAfter)</th>
              <th></th>
            </tr>
          </thead>
          <tbody>
            {sheets.map((s) => (
              <tr key={s.signupSheetID}>
                <td>{s.assignmentName}</td>
                <td>{s.notBefore}</td>
                <td>{s.notAfter}</td>
                <td>
                  <button onClick={() => setSelected(s)}>
                    View Slots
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