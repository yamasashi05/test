import React, { useCallback, useEffect, useState } from 'react';
import { useLocation } from 'react-router-dom';
import { FaRobot } from 'react-icons/fa';
import AIAssistantChat from './AIAssistantChat';
import './AIAssistantPage.css';

const AIAgent = () => {
  const location = useLocation();
  const [isOpen, setIsOpen] = useState(false);

  const handleOpen = useCallback(() => {
    setIsOpen(true);
  }, []);

  const handleClose = useCallback(() => {
    setIsOpen(false);
  }, []);

  useEffect(() => {
    window.dispatchEvent(
      new CustomEvent('ai-assistant-visibility', { detail: { open: isOpen } })
    );
  }, [isOpen]);

  useEffect(() => {
    setIsOpen(false);
  }, [location.pathname]);

  useEffect(() => {
    if (!isOpen) {
      return undefined;
    }

    const handleKeyDown = (event) => {
      if (event.key === 'Escape') {
        setIsOpen(false);
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isOpen]);

  useEffect(
    () => () => {
      window.dispatchEvent(
        new CustomEvent('ai-assistant-visibility', { detail: { open: false } })
      );
    },
    []
  );

  return (
    <>
      <div className="ai-agent-container">
        <button
          type="button"
          className="ai-agent-button"
          aria-haspopup="dialog"
          aria-expanded={isOpen}
          aria-label="Open AI assistant chat"
          onClick={handleOpen}
        >
          <FaRobot className="ai-agent-button__icon" />
          <span className="visually-hidden">OA Assistant</span>
        </button>
      </div>
      {isOpen && <AIAssistantChat onClose={handleClose} />}
    </>
  );
};

export default AIAgent;
