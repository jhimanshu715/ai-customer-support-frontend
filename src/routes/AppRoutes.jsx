import { BrowserRouter, Routes, Route, Navigate } from "react-router-dom";
import CustomerChat from "../customer/CustomerChat";
import AdminDashboard from "../admin/AdminDashboard";

function AppRoutes() {
  return (
    <BrowserRouter>
      <Routes>
        <Route path="/" element={<Navigate to="/chat" replace />} />
        <Route path="/chat" element={<CustomerChat />} />
        <Route path="/admin" element={<AdminDashboard />} />
      </Routes>
    </BrowserRouter>
  );
}

export default AppRoutes;