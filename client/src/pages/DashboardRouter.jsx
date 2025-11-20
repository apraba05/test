import { useAuth } from "../auth/AuthContext";
import TADashboard from "../dashboards/ta/TADashboard";
import StudentDashboard from "../dashboards/student/StudentDashboard";
import AdminDashboard from "../dashboards/admin/AdminDashboard";

export default function DashboardRouter() {
  const { user } = useAuth();

  if (!user) return <div>Error: No user loaded</div>;

  if (user.role === "ta") return <TADashboard />;
  if (user.role === "student") return <StudentDashboard />;
  if (user.role === "admin") return <AdminDashboard />;

  return <div>Unknown role: {user.role}</div>;
}