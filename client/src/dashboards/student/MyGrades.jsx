import { useEffect, useState } from "react";
import api from "../../api/http";
import { useAuth } from "../../auth/AuthContext";

export default function MyGrades() {
  const { user } = useAuth();
  const [grades, setGrades] = useState([]);

  useEffect(() => {
    api.get(`/grades?memberID=${user.memberID}`)
      .then(res => setGrades(res.data.data))
      .catch(() => setGrades([]));
  }, []);

  return (
    <div>
      <h2>My Grades</h2>

      <table border="1" cellPadding="10">
        <thead>
          <tr>
            <th>Slot</th>
            <th>Score</th>
            <th>Comments</th>
          </tr>
        </thead>
        <tbody>
          {grades.map(g => (
            <tr key={g.id}>
              <td>{g.slotName}</td>
              <td>{g.score}</td>
              <td>
                {g.comments?.length > 0
                  ? g.comments.join(", ")
                  : "No comments"}
              </td>
            </tr>
          ))}
        </tbody>
      </table>

      {grades.length === 0 && <p>No grades found.</p>}
    </div>
  );
}