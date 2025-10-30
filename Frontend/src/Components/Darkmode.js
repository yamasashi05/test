// Darkmode toggle button
import React, { useEffect, useState } from 'react';
import { Button } from 'react-bootstrap';

export default function Nightmode() {
  const [darkMode, setDarkMode] = useState(() => localStorage.getItem('darkMode') === 'true');

  useEffect(() => {
    // Persist preference
    localStorage.setItem('darkMode', String(darkMode));

    // Apply Bootstrap 5.3 color mode globally
    // This hooks into rules in `index.css` using :root[data-bs-theme='dark']
    const root = document.documentElement;
    root.setAttribute('data-bs-theme', darkMode ? 'dark' : 'light');

    // Backward compatibility if any legacy styles relied on a body class
    document.body.classList.toggle('dark-mode', darkMode);
  }, [darkMode]);

  return (
    <Button
      variant={darkMode ? 'light' : 'dark'}
      onClick={() => setDarkMode(!darkMode)}
      className="w-100"
    >
      {darkMode ? '☀️ Light Mode' : '🌙 Dark Mode'}
    </Button>
  );
}
