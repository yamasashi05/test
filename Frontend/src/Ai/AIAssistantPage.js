import React, { useCallback, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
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
    <div className="ai-assistant-page-container ai-assistant-page-container--modern">
      <section className="ai-assistant-page__welcome" aria-hidden="true">
        <div className="ai-assistant-page__welcome-inner">
          <p className="ai-assistant-page__eyebrow">Introducing</p>
          <h1 className="ai-assistant-page__title">OA Workspace Copilot</h1>
          <p className="ai-assistant-page__blurb">
            A calmer, more focused canvas for exploring insights, reviewing history, and collaborating with
            the assistant.
          </p>
        </div>
      </section>
      <main
        className="ai-assistant-page flex-grow-1 ai-assistant-page--modern"
        aria-label="AI assistant conversation page"
      >
        <AIAssistantChat onClose={handleClose} variant="page" />
      </main>
    </div>
  );
};

export default AIAssistantPage;
