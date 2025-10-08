import React, { useState } from 'react';
import { FaRobot } from 'react-icons/fa';
import AIAssistantChat from './AIAssistantChat';

const AIAgent = () => {
  const [isPreviewOpen, setIsPreviewOpen] = useState(false);
  const [isChatOpen, setIsChatOpen] = useState(false);

  const togglePanel = () => {
    setIsPreviewOpen((prev) => !prev);
  };

  const launchAssistant = () => {
    setIsPreviewOpen(false);
    setIsChatOpen(true);
  };

  const closeAssistant = () => {
    setIsChatOpen(false);
  };

  return (
    <div className="ai-agent-container">
      {isChatOpen && <AIAssistantChat onClose={closeAssistant} />}
      <button
        type="button"
        className="ai-agent-button"
        aria-haspopup="dialog"
        aria-expanded={isPreviewOpen}
        aria-label={isPreviewOpen ? 'Hide AI assistant preview' : 'Open AI assistant preview'}
        onClick={togglePanel}
      >
        <FaRobot className="ai-agent-button__icon" />
        <span className="visually-hidden">OA Assistant</span>
      </button>
    </div>
  );
};

export default AIAgent;
