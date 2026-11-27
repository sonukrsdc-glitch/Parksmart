import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import api, { errMsg } from '../api.js';
import { useAuth } from '../App.jsx';

function AuthForm({ mode }) {
  const { login } = useAuth();
  const [f, setF] = useState({ name: '', email: '', password: '' });
  const [error, setError] = useState(''); const [busy, setBusy] = useState(false);
  const set = (k) => (e) => setF({ ...f, [k]: e.target.value });
  const submit = async (e) => {
    e.preventDefault(); setBusy(true); setError('');
    try { login((await api.post('/auth/' + mode, f)).data); } catch (er) { setError(errMsg(er)); } finally { setBusy(false); }
  };
  return (
    <form className="card narrow" onSubmit={submit}>
      <h2>{mode === "login" ? "Welcome back" : "Create customer account"}</h2>
      {mode === 'register' && <label>Name<input value={f.name} onChange={set('name')} required /></label>}
      <label>Email<input type="email" value={f.email} onChange={set('email')} required /></label>
      <label>Password<input type="password" value={f.password} onChange={set('password')} required minLength={6} /></label>
      {error && <p className="err">{error}</p>}
      <button disabled={busy}>{busy ? 'Please wait…' : mode === 'login' ? 'Login' : 'Register'}</button>
      {mode === 'login' && <p>New here? <Link to="/register">Register</Link><br /><small>Demo: customer@parksmart.com / staff@parksmart.com / admin@parksmart.com — Password@123</small></p>}
    </form>
  );
}
export const Login = () => <AuthForm mode="login" />;
export const Register = () => <AuthForm mode="register" />;
