import { useEffect, useState } from "react";
import api from "../../api/http";
import { useAuth } from "../../auth/AuthContext";

export default function MyGrades() {
  const { user } = useAuth();
  const [grades, setGrades] = useState([]);

  useEffect(() => {
    api
      .get(`/grades?memberID=${user.memberID}`)
      .then((res) => setGrades(res.data.data || []))
      .catch(() => setGrades([]));
  }, [user.memberID]);

  function renderComments(g) {
    if (!Array.isArray(g.comments) || g.comments.length === 0) {
      return "No comments";
    }
    // comments are stored as { ts, text }
    return g.comments
      .map((c) => c.text || "")
      .filter(Boolean)
      .join(" | ");
  }

  return (
    <div>
      <h2>My Grades</h2>

      {grades.length === 0 ? (
        <p>No grades found.</p>
      ) : (
        <table border="1" cellPadding="4">
          <thead>
            <tr>
              <th>Signup Sheet ID</th>
              <th>Grade</th>
              <th>Comments</th>
            </tr>
          </thead>
          <tbody>
            {grades.map((g, idx) => (
              <tr key={idx}>
                <td>{g.signupSheetID}</td>
                <td>{g.grade}</td>
                <td>{renderComments(g)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      )}
    </div>
  );
}