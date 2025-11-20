import { useEffect, useState } from "react";
import api from "../../api/http";
import { useAuth } from "../../auth/AuthContext";

export default function MyGrades() {
  const { user } = useAuth();  // logged-in student
  const [grades, setGrades] = useState([]);
  const [loading, setLoading] = useState(true);

  async function loadGrades() {
    if (!user?.memberID) return;

    setLoading(true);
    try {
      const res = await api.get(`/grades?memberID=${user.memberID}`);
      console.log("Loaded grades:", res.data);
      setGrades(res.data.data || []);
    } catch (err) {
      console.error("Error loading grades:", err);
      setGrades([]);
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    loadGrades();
  }, [user?.memberID]);

  return (
    <div>
      <h2>My Grades</h2>

      {loading ? (
        <p>Loading…</p>
      ) : grades.length === 0 ? (
        <p>No grades yet.</p>
      ) : (
        <table border="1" cellPadding="5" style={{ width: "100%" }}>
          <thead>
            <tr>
              <th>Assignment</th>
              <th>Grade</th>
              <th>Comments</th>
            </tr>
          </thead>
          <tbody>
            {grades.map((g) => (
              <tr key={`${g.signupSheetID}-${g.memberID}`}>
                <td>{g.signupSheetID}</td>
                <td>{g.grade}</td>
                <td>
                  {g.comments?.length > 0 ? (
                    <ul>
                      {g.comments.map((c, i) => (
                        <li key={i}>
                          <b>{new Date(c.ts).toLocaleString()}:</b> {c.text}
                        </li>
                      ))}
                    </ul>
                  ) : (
                    "—"
                  )}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      )}
    </div>
  );
}