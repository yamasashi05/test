import React from 'react';
import ReactDOM from 'react-dom/client';
import 'bootstrap/dist/css/bootstrap.min.css';
import 'bootstrap/dist/js/bootstrap.bundle.min.js';
import './index.css';
import 'bootstrap-icons/font/bootstrap-icons.css';
import App from './App';
import reportWebVitals from './reportWebVitals';
import { BrowserRouter } from 'react-router-dom';


const resolveInitialDarkMode = () => {
  if (typeof window === 'undefined') {
    return false;
  }

  try {
    const storedValue = window.localStorage.getItem('darkMode');
    if (storedValue !== null) {
      return JSON.parse(storedValue);
    }
  } catch (error) {
    // Ignore malformed values and fall back to system preference.
  }

  if (window.matchMedia && window.matchMedia('(prefers-color-scheme: dark)').matches) {
    return true;
  }

  return false;
};

const applyThemePreference = (isDarkMode) => {
  if (typeof document === 'undefined') {
    return;
  }

  const theme = isDarkMode ? 'dark' : 'light';
  document.documentElement.setAttribute('data-bs-theme', theme);
  document.documentElement.style.colorScheme = theme;

  if (typeof window !== 'undefined') {
    try {
      window.dispatchEvent(new CustomEvent('theme-changed', { detail: theme }));
    } catch (error) {
      // Silently ignore environments where CustomEvent dispatching is not supported.
    }
  }
};

const initialDarkMode = resolveInitialDarkMode();
applyThemePreference(initialDarkMode);


const root = ReactDOM.createRoot(document.getElementById('root'));
root.render(
  <BrowserRouter>
    <App />

  </BrowserRouter>
);

// If you want to start measuring performance in your app, pass a function
// to log results (for example: reportWebVitals(console.log))
// or send to an analytics endpoint. Learn more: https://bit.ly/CRA-vitals
reportWebVitals();
