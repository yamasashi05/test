<<<<<<< HEAD
import React, { useEffect, useState } from 'react';
=======
import React, { useState } from 'react';
>>>>>>> parent of 59da7d3 (Revert "Merge branch 'feature/prefix-frontend' into feature/prefix")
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

<<<<<<< HEAD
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

=======
>>>>>>> parent of 59da7d3 (Revert "Merge branch 'feature/prefix-frontend' into feature/prefix")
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
