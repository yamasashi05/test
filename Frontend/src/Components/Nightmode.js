// Nightmode.js
import React, { useEffect, useState } from 'react';
import { Button } from 'react-bootstrap';

export default function Nightmode() {
  const [darkMode, setDarkMode] = useState(() => {
    return localStorage.getItem('darkMode') === 'true';
  });

  useEffect(() => {
    document.body.classList.toggle('dark-mode', darkMode);
    localStorage.setItem('darkMode', darkMode);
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
