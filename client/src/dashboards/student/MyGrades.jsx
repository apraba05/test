import { useEffect, useState } from "react";
import api from "../../api/http";
import { useAuth } from "../../auth/AuthContext";

export default function MyGrades() {
  const { user } = useAuth();
  const [grades, setGrades] = useState([]);
  const [sheetsById, setSheetsById] = useState({});
  const [loading, setLoading] = useState(true);

  async function loadData() {
    if (!user?.memberID) return;

    setLoading(true);
    try {
      const [gRes, sRes] = await Promise.all([
        api.get(`/grades?memberID=${user.memberID}`),
        user.termCode && user.section
          ? api.get(`/signup-sheets/${user.termCode}/${user.section}`)
          : Promise.resolve({ data: { data: [] } }),
      ]);

      const g = gRes.data.data || [];
      const sheets = sRes.data.data || [];

      const map = {};
      sheets.forEach((s) => {
        map[s.signupSheetID] = s.assignmentName;
      });

      setGrades(g);
      setSheetsById(map);
    } catch (err) {
      console.error("Error loading grades:", err);
      setGrades([]);
      setSheetsById({});
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    loadData();
  }, [user?.memberID, user?.termCode, user?.section]);

  return (
    <div>
      <h2>My Grades</h2>

      {loading ? (
        <p>Loading…</p>
      ) : grades.length === 0 ? (
        <p>No grades recorded yet.</p>
      ) : (
        <table
          border="1"
          cellPadding="8"
          style={{ width: "100%", borderCollapse: "collapse" }}
        >
          <thead style={{ backgroundColor: "#f2f2f2" }}>
            <tr>
              <th>Assignment</th>
              <th>Grade</th>
              <th>Comments (history)</th>
            </tr>
          </thead>
          <tbody>
            {grades.map((g) => {
              const name =
                sheetsById[g.signupSheetID] || `Sheet #${g.signupSheetID}`;
              return (
                <tr key={`${g.signupSheetID}-${g.memberID}`}>
                  <td>{name}</td>
                  <td>{g.grade}</td>
                  <td>
                    {Array.isArray(g.comments) && g.comments.length > 0 ? (
                      <ul style={{ paddingLeft: "20px", margin: 0 }}>
                        {g.comments.map((c, idx) => (
                          <li key={idx}>
                            <b>{new Date(c.ts).toLocaleString()}:</b> {c.text}
                          </li>
                        ))}
                      </ul>
                    ) : (
                      "—"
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