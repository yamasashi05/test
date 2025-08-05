import React, { useState, useEffect } from 'react';
import axios from 'axios';
import { useNavigate } from 'react-router-dom';
import Swal from 'sweetalert2';
import { motion } from 'framer-motion';

export default function AuthFormNew({ onAuthSuccess }) {
  const [form, setForm] = useState({
    username: '',
    email: '',
    password: '',
    confirmPassword: '',
    isRegister: false,
  });
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);
  const [forgotMode, setForgotMode] = useState(false);
  const [animationKey, setAnimationKey] = useState(0);
  const navigate = useNavigate();

  useEffect(() => {
    document.body.style.overflow = 'hidden'; // disable scroll
    return () => {
      document.body.style.overflow = 'auto'; // reset on unmount
    };
  }, []);

  const handleChange = (e) => {
    setForm({ ...form, [e.target.name]: e.target.value });
  };

  const toggleMode = () => {
    setForm({
      username: '',
      email: '',
      password: '',
      confirmPassword: '',
      isRegister: !form.isRegister,
    });
    setError('');
    setForgotMode(false);
    setAnimationKey(prev => prev + 1); // trigger animation reset
  };

  const handleForgot = async () => {
    if (!form.email) {
      setError('Please enter your email to reset password.');
      return;
    }
    try {
      const res = await axios.post(`${process.env.REACT_APP_API_URL}/api/auth/forgot-password`, {
        email: form.email,
      });
      await Swal.fire({
        icon: 'info',
        title: 'Reset Link Sent',
        text: res.data.message,
        confirmButtonColor: '#D80210'
      });
      setForgotMode(false);
      setAnimationKey(prev => prev + 1); // trigger re-animation
    } catch (err) {
      setError(err.response?.data?.error || 'An error occurred.');
    }
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    const base = `${process.env.REACT_APP_API_URL}`;
    const url = `${base}/api/auth/${form.isRegister ? 'register' : 'login'}`;

    if (!form.username || !form.password || (form.isRegister && (!form.confirmPassword || !form.email))) {
      setError('Please fill all information.');
      return;
    }
    if (form.isRegister && form.password !== form.confirmPassword) {
      setError('Passwords do not match');
      return;
    }

    setLoading(true);
    try {
      const payload = form.isRegister
        ? {
            username: form.username,
            email: form.email,
            password: form.password,
            confirmPassword: form.confirmPassword,
          }
        : { username: form.username, password: form.password };

      const res = await axios.post(url, payload);

      if (form.isRegister) {
        await Swal.fire({
          icon: 'success',
          title: 'Registration Successful!',
          text: 'Please confirm your email before logging in.',
          confirmButtonColor: '#D80210'
        });
        setForm({ username: '', email: '', password: '', confirmPassword: '', isRegister: false });
        setAnimationKey(prev => prev + 1);
      } else {
        localStorage.setItem('token', res.data.token);
        localStorage.setItem('role', res.data.user.role);
        localStorage.setItem('username', res.data.user.username);

        await axios.post(`${base}/api/auth/log`, {
          username: res.data.user.username,
          action: 'Login',
          role: res.data.user.role,
          timestamp: new Date().toISOString(),
        });

        onAuthSuccess?.(res.data.user);
        navigate('/dashboardformonth');
      }
    } catch (err) {
      setError(err.response?.data?.error || 'Error logging in.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div
      className="container-fluid d-flex justify-content-center align-items-center min-vh-100"
      style={{ backgroundColor: '#eaeaea'}}
    >
      <div className="row shadow rounded overflow-hidden" style={{ maxWidth: 900, width: '100%' }} key={animationKey}>
        {/* Left Panel */}
        <div className="col-md-5 bg-white text-center d-flex flex-column align-items-center justify-content-center p-4">
          <motion.img
            src="/favicon.ico"
            alt="logo"
            className="rounded-circle mb-3"
            style={{ width: 100, height: 100 }}
            initial={{ scale: 0 }}
            animate={{ scale: 1 }}
            transition={{ type: 'spring', stiffness: 100, damping: 10 }}
          />
          <motion.h4
            className="fw-bold"
            initial={{ y: -20, opacity: 0 }}
            animate={{ y: 0, opacity: 1 }}
            transition={{ delay: 0.3 }}
          >
            WELCOME!
          </motion.h4>
          <motion.p
            className="text-muted"
            initial={{ y: 20, opacity: 0 }}
            animate={{ y: 0, opacity: 1 }}
            transition={{ delay: 0.5 }}
          >
            Log in to continue
          </motion.p>
        </div>

        {/* Right Panel */}
        <motion.div
          className="col-md-7 bg-dark text-white p-5"
          style={{ backgroundColor: '#D80210' }}
          initial={{ x: 100, opacity: 0 }}
          animate={{ x: 0, opacity: 1 }}
          transition={{ duration: 0.5, ease: 'easeOut' }}
          key={animationKey + '-panel'}
        >
          <h4 className="mb-4 text-center">
            {forgotMode ? 'Reset Password' : form.isRegister ? 'Register' : 'Login'}
          </h4>

          <form onSubmit={forgotMode ? (e) => { e.preventDefault(); handleForgot(); } : handleSubmit}>
            <div className="mb-3">
              <input
                type="text"
                name="username"
                placeholder="Username"
                value={form.username}
                onChange={handleChange}
                className="form-control"
                style={{ color: 'black' }}
                required={!forgotMode}
              />
            </div>

            {(form.isRegister || forgotMode) && (
              <div className="mb-3">
                <input
                  type="email"
                  name="email"
                  placeholder="Email"
                  value={form.email}
                  onChange={handleChange}
                  className="form-control"
                  required
                />
              </div>
            )}

            {!forgotMode && (
              <div className="mb-3 position-relative">
                <input
                  type={showPassword ? 'text' : 'password'}
                  name="password"
                  placeholder="Password"
                  value={form.password}
                  onChange={handleChange}
                  className="form-control pe-5"
                  required
                />
                <button
                  type="button"
                  className="btn position-absolute top-50 end-0 translate-middle-y me-2 p-0 border-0 bg-transparent"
                  onClick={() => setShowPassword(!showPassword)}
                  tabIndex={-1}
                  style={{ zIndex: 10 }}
                >
                  <i className={`bi ${showPassword ? 'bi-eye' : 'bi-eye-slash'}`}></i>
                </button>
              </div>
            )}

            {form.isRegister && (
              <div className="mb-3 position-relative">
                <input
                  type={showConfirmPassword ? 'text' : 'password'}
                  name="confirmPassword"
                  placeholder="Confirm Password"
                  value={form.confirmPassword}
                  onChange={handleChange}
                  className="form-control pe-5"
                  required
                />
                <button
                  type="button"
                  className="btn position-absolute top-50 end-0 translate-middle-y me-2 p-0 border-0 bg-transparent"
                  onClick={() => setShowConfirmPassword(!showConfirmPassword)}
                  tabIndex={-1}
                  style={{ zIndex: 10 }}
                >
                  <i className={`bi ${showConfirmPassword ? 'bi-eye' : 'bi-eye-slash'}`}></i>
                </button>
              </div>
            )}

            {/* Submit Button with Animation */}
            <motion.button
              type="submit"
              whileHover={{ scale: 1.05 }}
              whileTap={{ scale: 0.95 }}
              className="btn w-100"
              style={{ backgroundColor: '#D80210', color: 'white' }}
            >
              {loading ? 'Wait a moment...' : forgotMode ? 'Reset' : form.isRegister ? 'Register' : 'Login'}
            </motion.button>
          </form>

          {error && <p className="text-warning mt-3 text-center">{error}</p>}

          <div className="text-center mt-3">
            {!forgotMode && (
              <p style={{ color: 'gray' }}>
                {form.isRegister ? 'Have an account? ' : 'Do not have an account? '}
                <button
                  onClick={toggleMode}
                  className="btn btn-link p-0"
                  style={{ color: 'white', textDecoration: 'underline' }}
                >
                  {form.isRegister ? 'Login' : 'Create an account'}
                </button>
              </p>
            )}
            <p style={{ color: 'gray' }}>
              {forgotMode ? '' : 'Forgot your '}
              <button
                onClick={() => {
                  setForgotMode(!forgotMode);
                  setForm({ username: '', email: '', password: '', confirmPassword: '', isRegister: false });
                  setError('');
                  setAnimationKey(prev => prev + 1);
                }}
                className="btn btn-link p-0"
                style={{ color: 'white', textDecoration: 'underline' }}
              >
                {forgotMode ? 'Back to Login' : 'Password?'}
              </button>
            </p>
          </div>
        </motion.div>
      </div>
    </div>
  );
}
