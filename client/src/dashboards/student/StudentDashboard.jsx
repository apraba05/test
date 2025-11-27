import { useState } from "react";
import SheetsList from "./SheetsList";
import MyGrades from "./MyGrades";
import MySlots from "./MySlots";
import { useAuth } from "../../auth/AuthContext";
import { useNavigate } from "react-router-dom";

export default function StudentDashboard() {
  const { logout } = useAuth();
  const navigate = useNavigate();
  const [page, setPage] = useState("sheets");

  function handleLogout() {
    logout();
    navigate("/login");
  }

  return (
    <div style={{ display: "flex", flexDirection: "column", height: "100vh" }}>
      {/* Header */}
      <div style={{
        display: "flex",
        justifyContent: "flex-end",
        padding: "10px 20px",
        background: "#f8f9fa",
        borderBottom: "1px solid #ddd",
        gap: "10px"
      }}>
        <button onClick={() => navigate("/change-password")}>Change Password</button>
        <button
          onClick={handleLogout}
          style={{ background: "#d9534f", color: "white" }}
        >
          Logout
        </button>
      </div>

      <div style={{ display: "flex", flex: 1 }}>
        {/* Sidebar */}
        <div style={{
          width: "220px",
          background: "#f2f2f2",
          padding: "20px",
          display: "flex",
          flexDirection: "column",
          gap: "10px"
        }}>
          <button onClick={() => setPage("sheets")}>Signup Sheets</button>
          <button onClick={() => setPage("myslots")}>My Slots</button>
          <button onClick={() => setPage("grades")}>My Grades</button>
        </div>

        {/* Content */}
        <div style={{ flex: 1, padding: "30px" }}>
          {page === "sheets" && <SheetsList />}
          {page === "myslots" && <MySlots />}
          {page === "grades" && <MyGrades />}
        </div>
      </div>
    </div>
  );



}