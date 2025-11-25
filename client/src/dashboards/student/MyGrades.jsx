import { useEffect, useState } from "react";
import api from "../../api/http";
import { useAuth } from "../../auth/AuthContext";

export default function MyGrades() {
  const { user } = useAuth();
  const [grades, setGrades] = useState([]);
  const [sheetsById, setSheetsById] = useState({});

  useEffect(() => {
    async function load() {
      try {
        const [gradesRes, sheetsRes] = await Promise.all([
          api.get(`/grades?memberID=${user.memberID}`),
          api.get(`/signup-sheets/${user.termCode}/${user.section}`),
        ]);

        setGrades(gradesRes.data.data || []);

        const map = {};
        (sheetsRes.data.data || []).forEach((s) => {
          map[s.signupSheetID] = s;
        });
        setSheetsById(map);
      } catch (err) {
        console.error("Error loading grades:", err);
        setGrades([]);
        setSheetsById({});
      }
    }

    load();
  }, [user.memberID, user.termCode, user.section]);

  const rows = grades.map((g) => {
    const sheet = sheetsById[g.signupSheetID];
    const assignmentName =
      sheet?.assignmentName || `Sheet ${g.signupSheetID}`;

    let commentsText = "No comments";
    if (Array.isArray(g.comments) && g.comments.length > 0) {
      commentsText = g.comments
        .map((c) => c.text)
        .filter(Boolean)
        .join("; ");
    }

    return {
      key: `${g.memberID}-${g.signupSheetID}`,
      assignmentName,
      grade: g.grade,
      commentsText,
    };
  });

  return (
    <div>
      <h2>My Grades</h2>

      {rows.length === 0 && <p>No grades recorded yet.</p>}

      {rows.length > 0 && (
        <table border="1" cellPadding="8">
          <thead>
            <tr>
              <th>Assignment</th>
              <th>Grade</th>
              <th>Comments</th>
            </tr>
          </thead>
          <tbody>
            {rows.map((r) => (
              <tr key={r.key}>
                <td>{r.assignmentName}</td>
                <td>{r.grade}</td>
                <td>{r.commentsText}</td>
              </tr>
            ))}
          </tbody>
        </table>
      )}
    </div>
  );
}
