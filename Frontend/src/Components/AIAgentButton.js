import React, { useState } from 'react';
import { FaRobot } from 'react-icons/fa';

const AIAgentButton = () => {
  const [isOpen, setIsOpen] = useState(false);

  const togglePanel = () => {
    setIsOpen((prev) => !prev);
  };

  return (
    <div className="ai-agent-container">
      {isOpen && (
        <div className="ai-agent-panel shadow-lg">
          <div className="ai-agent-panel__header d-flex justify-content-between align-items-start">
            <div>
              <p className="ai-agent-panel__eyebrow mb-1">Need a hand?</p>
              <h2 className="ai-agent-panel__title">AIDA, your AI assistant</h2>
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
          <button type="button" className="ai-agent-panel__cta">
            Launch assistant
          </button>
        </div>
      )}

      <button
        type="button"
        className="ai-agent-button"
        aria-haspopup="dialog"
        aria-expanded={isOpen}
        aria-label={isOpen ? 'Hide AI assistant preview' : 'Open AI assistant preview'}
        onClick={togglePanel}
      >
        <FaRobot className="ai-agent-button__icon" />
        <span className="visually-hidden">AI Assistant</span>
      </button>
    </div>
  );
};

export default AIAgentButton;
