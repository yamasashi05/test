import React, { useCallback, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import AIAssistantChat from '../Components/AIAssistantChat';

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

  const handleClose = useCallback(() => {
    if (window.history.length > 1) {
      navigate(-1);
    } else {
      navigate('/my-timesheet');
    }
  }, [navigate]);

  return (
    <main className="ai-assistant-page" aria-label="AI assistant conversation page">
      <AIAssistantChat onClose={handleClose} variant="page" />
    </main>
  );
};

export default AIAssistantPage;
