import { useEffect, useState } from "react";
import api from "../../api/http";
import SlotsList from "./SlotsList";
import { useAuth } from "../../auth/AuthContext";

export default function SheetsList() {
  const { user } = useAuth();

  const [sheets, setSheets] = useState([]);
  const [selected, setSelected] = useState(null);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    if (!user?.termCode || !user?.section) {
      setSheets([]);
      return;
    }

    setLoading(true);
    api
      .get(`/signup-sheets/${user.termCode}/${user.section}`)
      .then((res) => setSheets(res.data.data || []))
      .catch(() => setSheets([]))
      .finally(() => setLoading(false));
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
      <h2>Signup Sheets</h2>

      {loading && <p>Loading…</p>}

      {!loading && sheets.length === 0 && (
        <p>No signup sheets available for your course.</p>
      )}

      {sheets.length > 0 && (
        <table border="1" cellPadding="8">
          <thead>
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