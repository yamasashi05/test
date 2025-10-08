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
      {isPreviewOpen && (
        <div className="ai-agent-panel shadow-lg">
          <div className="ai-agent-panel__header d-flex justify-content-between align-items-start">
            <div>
              <p className="ai-agent-panel__eyebrow mb-1">Need a hand?</p>
              <h2 className="ai-agent-panel__title ">OA Assistant</h2>
            </div>
            <button
              type="button"
              className="ai-agent-panel__close"
              aria-label="Close AI assistant preview"
              onClick={togglePanel}
            >
              &times;
            </button>
          </div>
          <p className="ai-agent-panel__body mb-3">
            Start a conversation to get instant guidance, automate repetitive tasks, or
            discover insights across your workspace.
          </p>
          <button type="button" className="ai-agent-panel__cta" onClick={launchAssistant}>
            Launch OA Assistant
          </button>
        </div>
      )}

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
