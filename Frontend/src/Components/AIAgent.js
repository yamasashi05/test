import React, { useEffect, useState } from 'react';
import { FaRobot } from 'react-icons/fa';
import AIAssistantChat from './AIAssistantChat';

const AIAgent = () => {
  const [isChatOpen, setIsChatOpen] = useState(false);

  const launchAssistant = () => {
    setIsChatOpen(true);
  };

  const closeAssistant = () => {
    setIsChatOpen(false);
  };

  useEffect(() => {
    window.dispatchEvent(
      new CustomEvent('ai-assistant-visibility', { detail: { open: isChatOpen } })
    );

    return () => {
      if (isChatOpen) {
        window.dispatchEvent(
          new CustomEvent('ai-assistant-visibility', { detail: { open: false } })
        );
      }
    };
  }, [isChatOpen]);

  useEffect(() => {
    const handleOpenRequest = (event) => {
      const action = event?.detail?.action;
      if (action === 'toggle') {
        setIsChatOpen((prev) => !prev);
        return;
      }
      if (action === 'close') {
        setIsChatOpen(false);
        return;
      }
      setIsChatOpen(true);
    };

    window.addEventListener('ai-assistant-open-request', handleOpenRequest);
    return () => window.removeEventListener('ai-assistant-open-request', handleOpenRequest);
  }, []);

  return (
    <div className="ai-agent-container">
      {isChatOpen && <AIAssistantChat onClose={closeAssistant} />}
      <button
        type="button"
        className={`ai-agent-button${isChatOpen ? ' ai-agent-button--hidden' : ''}`}
        aria-haspopup="dialog"
        aria-expanded={isChatOpen}
        aria-label={isChatOpen ? 'Hide AI assistant chat' : 'Open AI assistant chat'}
        onClick={launchAssistant}
      >
        <FaRobot className="ai-agent-button__icon" />
        <span className="visually-hidden">OA Assistant</span>
      </button>
    </div>
  );
};

export default AIAgent;
