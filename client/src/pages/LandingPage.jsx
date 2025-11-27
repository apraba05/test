import { useState } from "react";
import { Link } from "react-router-dom";
import api from "../api/http";

export default function LandingPage() {
  const [termCode, setTermCode] = useState("");
  const [section, setSection] = useState("");
  const [sheets, setSheets] = useState([]);
  const [slotsBySheet, setSlotsBySheet] = useState({});
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  async function handleSearch(e) {
    e.preventDefault();
    setError("");
    setSheets([]);
    setSlotsBySheet({});
    if (!termCode || !section) {
      setError("Please enter term code and section.");
      return;
    }

    setLoading(true);
    try {
      const res = await api.get(`/signup-sheets/${termCode}/${section}`);
      setSheets(res.data.data || []);
      if ((res.data.data || []).length === 0) {
        setError("No signup sheets found for that course.");
      }
    } catch (err) {
      console.error("Search error:", err);
      setError("Error searching for signup sheets.");
    } finally {
      setLoading(false);
    }
  }

  async function loadSlots(sheet) {
    try {
      const res = await api.get(
        `/signup-sheets/${sheet.signupSheetID}/slots`
      );
      setSlotsBySheet((prev) => ({
        ...prev,
        [sheet.signupSheetID]: res.data.data || [],
      }));
    } catch (err) {
      console.error("Error loading slots:", err);
    }
  }

  return (
    <div style={{ padding: "20px" }}>
      <h1>Signup Manager</h1>
      <p>
        This application lets TAs create signup sheets and students sign up for
        slots, view their bookings, and see their grades.
      </p>

      <div style={{ marginTop: "20px" }}>
        <Link
          to="/login"
          style={{
            display: "inline-block",
            backgroundColor: "#1a73e8",
            color: "white",
            padding: "10px 20px",
            borderRadius: "4px",
            textDecoration: "none",
            fontWeight: "bold",
            fontSize: "16px"
          }}
        >
          Login
        </Link>
      </div>

      <hr />

      <h2>Search Signup Sheets (Public)</h2>
      <form onSubmit={handleSearch} style={{ marginBottom: "15px" }}>
        <input
          placeholder="Term Code (e.g. 202530)"
          value={termCode}
          onChange={(e) => setTermCode(e.target.value)}
          style={{ marginRight: "8px" }}
        />
        <input
          placeholder="Section (e.g. 1)"
          value={section}
          onChange={(e) => setSection(e.target.value)}
          style={{ marginRight: "8px" }}
        />
        <button type="submit">Search</button>
      </form>

      {loading && <p>Searching…</p>}
      {error && <p style={{ color: "red" }}>{error}</p>}

      {sheets.length > 0 && (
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
              <th>Slots</th>
            </tr>
          </thead>
          <tbody>
            {sheets.map((s) => {
              const slots = slotsBySheet[s.signupSheetID] || [];
              return (
                <tr key={s.signupSheetID}>
                  <td>{s.assignmentName}</td>
                  <td>{s.notBefore}</td>
                  <td>{s.notAfter}</td>
                  <td>
                    <button onClick={() => loadSlots(s)}>View Slots</button>
                    {slots.length > 0 && (
                      <ul style={{ marginTop: "5px" }}>
                        {slots.map((sl) => (
                          <li key={sl.slotID}>
                            Slot #{sl.slotID} – {sl.start} ({sl.slotDuration}{" "}
                            mins, max {sl.maxMembers} members)
                          </li>
                        ))}
                      </ul>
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
