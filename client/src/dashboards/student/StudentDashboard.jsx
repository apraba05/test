import { useState } from "react";
import SheetsList from "./SheetsList";
import MyGrades from "./MyGrades";
import MySlots from "./MySlots";

export default function StudentDashboard() {
  const [page, setPage] = useState("sheets");

  return (
    <div style={{ display: "flex", height: "100vh" }}>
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
  );
}