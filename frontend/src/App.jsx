import React, { createContext, useContext, useState } from 'react';
import { Routes, Route, Link, Navigate, useNavigate } from 'react-router-dom';
import { Login, Register } from './pages/Auth.jsx';
import Facilities from './pages/Facilities.jsx';
import FacilityDetail from './pages/FacilityDetail.jsx';
import Bookings from './pages/Bookings.jsx';
import Staff from './pages/Staff.jsx';
import Admin from './pages/Admin.jsx';
import Dashboard from './pages/Dashboard.jsx';

const Auth = createContext();
export const useAuth = () => useContext(Auth);

function Guard({ roles, children }) {
  const { user } = useAuth();
  if (!user) return <Navigate to="/login" />;
  if (roles && !roles.includes(user.role)) return <p className="card">Not authorized.</p>;
  return children;
}
export default function App() {
  const [user, setUser] = useState(() => JSON.parse(localStorage.getItem('user') || 'null'));
  const nav = useNavigate();
  const login = (d) => { localStorage.setItem('token', d.token); localStorage.setItem('user', JSON.stringify(d.user)); setUser(d.user); nav('/'); };
  const logout = () => { localStorage.clear(); setUser(null); nav('/login'); };
  return (
    <Auth.Provider value={{ user, login }}>
      <nav className="nav">
        <b>ParkSmart</b>
        <Link to="/">Facilities</Link>
        {user?.role === 'customer' && <Link to="/bookings">My bookings</Link>}
        {['staff', 'admin'].includes(user?.role) && <><Link to="/staff">Check-in/out</Link><Link to="/dashboard">Dashboard</Link></>}
        {user?.role === 'admin' && <Link to="/admin">Admin</Link>}
        <span className="grow" />
        {user ? <><span>{user.name} ({user.role})</span><button onClick={logout}>Logout</button></> : <><Link to="/login">Login</Link><Link to="/register">Register</Link></>}
      </nav>
      <main>
        <Routes>
          <Route path="/" element={<Facilities />} />
          <Route path="/facility/:id" element={<FacilityDetail />} />
          <Route path="/login" element={<Login />} />
          <Route path="/register" element={<Register />} />
          <Route path="/bookings" element={<Guard roles={['customer']}><Bookings /></Guard>} />
          <Route path="/staff" element={<Guard roles={['staff', 'admin']}><Staff /></Guard>} />
          <Route path="/dashboard" element={<Guard roles={['staff', 'admin']}><Dashboard /></Guard>} />
          <Route path="/admin" element={<Guard roles={['admin']}><Admin /></Guard>} />
        </Routes>
      </main>
    </Auth.Provider>
  );
}
