import { useState } from "react";
import { useAuth } from "../auth/AuthContext";
import { useNavigate } from "react-router-dom";

export default function ChangePasswordPage() {
  const { changePassword } = useAuth();
  const navigate = useNavigate();

  const [oldPassword, setOldPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");

  async function handleChange(e) {
    e.preventDefault();

    try {
      await changePassword(oldPassword, newPassword);
      navigate("/dashboard");
    } catch (err) {
      alert("Password change failed");
    }
  }

  return (
    <div>
      <h1>Change Password</h1>

      <form onSubmit={handleChange}>
        <input
          placeholder="Old Password"
          type="password"
          value={oldPassword}
          onChange={(e) => setOldPassword(e.target.value)}
        />

        <input
          placeholder="New Password"
          type="password"
          value={newPassword}
          onChange={(e) => setNewPassword(e.target.value)}
        />

        <button type="submit">Update Password</button>
      </form>
    </div>
  );
}