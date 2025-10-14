import React, { useCallback, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import Sidebar from '../Components/Sidebar';
import AIAssistantChat from './AIAssistantChat';
import './AIAssistantChat.css';

const AIAssistantPage = () => {
  const navigate = useNavigate();

  useEffect(() => {
    window.dispatchEvent(
      new CustomEvent('ai-assistant-visibility', { detail: { open: true } })
    );

    return () => {
      window.dispatchEvent(
        new CustomEvent('ai-assistant-visibility', { detail: { open: false } })
      );
    };
  }, []);

  useEffect(() => {
    document.body.classList.add('ai-assistant-no-scroll');

    return () => {
      document.body.classList.remove('ai-assistant-no-scroll');
    };
  }, []);

  const handleClose = useCallback(() => {
    if (window.history.length > 1) {
      navigate(-1);
    } else {
      navigate('/my-timesheet');
    }
  }, [navigate]);

  return (
    <div className="ai-assistant-page-container">
      <Sidebar />
      <main
        className="ai-assistant-page flex-grow-1"
        aria-label="AI assistant conversation page"
      >
        <AIAssistantChat onClose={handleClose} variant="page" />
      </main>
    </div>
  );
};

export default AIAssistantPage;
