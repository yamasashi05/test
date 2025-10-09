import React from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { FaRobot } from 'react-icons/fa';

const AIAgent = () => {
  const navigate = useNavigate();
  const location = useLocation();

  const handleOpen = () => {
    if (location.pathname !== '/ai-assistant') {
      navigate('/ai-assistant');
    }
  };

  return (
    <div className="ai-agent-container">
      <button
        type="button"
        className="ai-agent-button"
        aria-haspopup="dialog"
        aria-expanded={false}
        aria-label="Open AI assistant chat"
        onClick={handleOpen}
      >
        <FaRobot className="ai-agent-button__icon" />
        <span className="visually-hidden">OA Assistant</span>
      </button>
    </div>
  );
};

export default AIAgent;
