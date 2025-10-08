import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { FaPaperPlane, FaTimes, FaUpload } from 'react-icons/fa';
import api from '../api';

const MAX_FILES = 5;
const MAX_FILE_SIZE = 15 * 1024 * 1024; // 15 MB

const DEFAULT_SCOPES = {
  includeSiteMap: true,
  includeDatabase: true,
  includeDocs: true,
};

const initialMessage = {
  id: 'assistant-intro',
  role: 'assistant',
  content:
    'Hi! I am OA Assistant. I can analyze data from across the OA workspace, including live pages, documentation, and the connected database. Ask me anything or drop files for deeper analysis.',
};

const formatBytes = (bytes) => {
  if (!Number.isFinite(bytes)) return '0 B';
  if (bytes === 0) return '0 B';
  const units = ['B', 'KB', 'MB', 'GB'];
  const index = Math.min(Math.floor(Math.log(bytes) / Math.log(1024)), units.length - 1);
  return `${(bytes / 1024 ** index).toFixed(index === 0 ? 0 : 1)} ${units[index]}`;
};

const buildAttachmentPreview = (file) => ({
  name: file.name,
  size: file.size,
  type: file.type,
});

const extractErrorMessage = (error) => {
  if (!error) return 'Something went wrong';
  if (error.response?.data?.error) return error.response.data.error;
  if (error.message) return error.message;
  return 'Something went wrong';
};

const AIAssistantChat = ({ onClose }) => {
  const [messages, setMessages] = useState([initialMessage]);
  const [inputValue, setInputValue] = useState('');
  const [pendingFiles, setPendingFiles] = useState([]);
  const [scopes, setScopes] = useState(DEFAULT_SCOPES);
  const [isLoading, setIsLoading] = useState(false);
  const [formError, setFormError] = useState('');

  const messageListRef = useRef(null);
  const fileInputRef = useRef(null);

  useEffect(() => {
    if (messageListRef.current) {
      messageListRef.current.scrollTop = messageListRef.current.scrollHeight;
    }
  }, [messages, isLoading]);

  const canSubmit = useMemo(() => {
    return inputValue.trim().length > 0 || pendingFiles.length > 0;
  }, [inputValue, pendingFiles]);

  const handleScopeChange = (event) => {
    const { name, checked } = event.target;
    setScopes((prev) => ({ ...prev, [name]: checked }));
  };

  const handleFileSelection = (event) => {
    const selected = Array.from(event.target.files || []);
    if (!selected.length) return;

    const updated = [...pendingFiles];
    const errors = [];

    for (const file of selected) {
      if (updated.length >= MAX_FILES) {
        errors.push(`You can attach up to ${MAX_FILES} files per question.`);
        break;
      }

      if (file.size > MAX_FILE_SIZE) {
        errors.push(`${file.name} exceeds the ${formatBytes(MAX_FILE_SIZE)} limit.`);
        continue;
      }

      updated.push(file);
    }

    if (errors.length) {
      setFormError(errors.join(' '));
    } else {
      setFormError('');
    }

    setPendingFiles(updated);
    if (fileInputRef.current) {
      fileInputRef.current.value = '';
    }
  };

  const handleRemoveFile = useCallback((name) => {
    setPendingFiles((prev) => prev.filter((file) => file.name !== name));
  }, []);

  const handleSubmit = async (event) => {
    event.preventDefault();
    if (!canSubmit || isLoading) {
      setFormError('Ask a question or attach a file to continue.');
      return;
    }

    setFormError('');
    const question = inputValue.trim() || 'Analyze the uploaded files and summarize key findings.';
    const attachmentsMeta = pendingFiles.map(buildAttachmentPreview);
    const userMessage = {
      id: `user-${Date.now()}`,
      role: 'user',
      content: question,
      attachments: attachmentsMeta,
      scopes,
    };

    setMessages((prev) => [...prev, userMessage]);
    setIsLoading(true);

    try {
      const formData = new FormData();
      formData.append('question', question);
      formData.append('contextOptions', JSON.stringify(scopes));
      pendingFiles.forEach((file) => {
        formData.append('files', file);
      });

      const response = await api.post('/assistant/query', formData, {
        headers: { 'Content-Type': 'multipart/form-data' },
      });

      const payload = response?.data?.data || {};
      const assistantMessage = {
        id: `assistant-${Date.now()}`,
        role: 'assistant',
        content: payload.answer || 'I was not able to generate an answer.',
        context: payload.context,
        sources: payload.sources || [],
        attachments: payload.attachments || [],
      };

      setMessages((prev) => [...prev, assistantMessage]);
      setInputValue('');
      setPendingFiles([]);
      if (fileInputRef.current) {
        fileInputRef.current.value = '';
      }
    } catch (error) {
      const message = extractErrorMessage(error);
      setMessages((prev) => [
        ...prev,
        {
          id: `assistant-error-${Date.now()}`,
          role: 'assistant',
          content: `I could not complete that request: ${message}`,
        },
      ]);
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <div className="ai-assistant-overlay" role="dialog" aria-modal="true" aria-label="OA Assistant chat panel">
      <div className="ai-assistant-panel">
        <header className="ai-assistant-header">
          <div>
            <p className="ai-assistant-header__eyebrow">OA Assistant</p>
            <h3 className="ai-assistant-header__title">Workspace AI Copilot</h3>
          </div>
          <button type="button" className="ai-assistant-header__close" onClick={onClose} aria-label="Close assistant">
            <FaTimes />
          </button>
        </header>

        <section className="ai-assistant-scopes" aria-label="Context sources">
          <p className="ai-assistant-scopes__title">Context to analyze</p>
          <div className="ai-assistant-scopes__options">
            <label className="ai-assistant-checkbox">
              <input
                type="checkbox"
                name="includeSiteMap"
                checked={scopes.includeSiteMap}
                onChange={handleScopeChange}
              />
              <span>Website pages</span>
            </label>
            <label className="ai-assistant-checkbox">
              <input
                type="checkbox"
                name="includeDatabase"
                checked={scopes.includeDatabase}
                onChange={handleScopeChange}
              />
              <span>Database snapshot</span>
            </label>
            <label className="ai-assistant-checkbox">
              <input
                type="checkbox"
                name="includeDocs"
                checked={scopes.includeDocs}
                onChange={handleScopeChange}
              />
              <span>Documentation</span>
            </label>
          </div>
        </section>

        <div className="ai-assistant-messages" ref={messageListRef}>
          {messages.map((message) => (
            <article key={message.id} className={`ai-assistant-message ai-assistant-message--${message.role}`}>
              <div className="ai-assistant-message__bubble">
                <div className="ai-assistant-message__text">{message.content}</div>
                {message.attachments?.length ? (
                  <ul className="ai-assistant-attachment-list">
                    {message.attachments.map((file) => (
                      <li key={`${message.id}-${file.name}`}>
                        <span className="ai-assistant-attachment-name">{file.name}</span>
                        <span className="ai-assistant-attachment-meta">{formatBytes(file.size)}</span>
                      </li>
                    ))}
                  </ul>
                ) : null}
                {message.sources?.length ? (
                  <details className="ai-assistant-sources">
                    <summary>Context sources</summary>
                    <ul>
                      {message.sources.map((source, index) => (
                        <li key={`${message.id}-source-${index}`}>
                          {source.path ? `${source.type}: ${source.path}` : source.table ? `${source.type}: ${source.table}` : source.message || source.type}
                        </li>
                      ))}
                    </ul>
                  </details>
                ) : null}
              </div>
            </article>
          ))}
          {isLoading && (
            <div className="ai-assistant-typing">Analyzing data across the workspace…</div>
          )}
        </div>

        <form className="ai-assistant-form" onSubmit={handleSubmit}>
          <div className="ai-assistant-upload">
            <input
              ref={fileInputRef}
              id="assistant-file-input"
              type="file"
              multiple
              onChange={handleFileSelection}
              aria-label="Upload files for the assistant"
            />
            <label htmlFor="assistant-file-input" className="ai-assistant-upload__label">
              <FaUpload aria-hidden="true" />
              <span>Upload files</span>
            </label>
            <span className="ai-assistant-upload__hint">PDF, images, spreadsheets — up to {MAX_FILES} files.</span>
          </div>

          {pendingFiles.length > 0 && (
            <ul className="ai-assistant-upload-list">
              {pendingFiles.map((file) => (
                <li key={file.name}>
                  <span>{file.name}</span>
                  <span className="ai-assistant-upload-list__meta">{formatBytes(file.size)}</span>
                  <button type="button" onClick={() => handleRemoveFile(file.name)} aria-label={`Remove ${file.name}`}>
                    Remove
                  </button>
                </li>
              ))}
            </ul>
          )}

          {formError && <p className="ai-assistant-error" role="alert">{formError}</p>}

          <div className="ai-assistant-input-row">
            <textarea
              value={inputValue}
              onChange={(event) => setInputValue(event.target.value)}
              placeholder="Ask a question about your workspace data…"
              rows={3}
              disabled={isLoading}
            />
            <button type="submit" className="ai-assistant-submit" disabled={!canSubmit || isLoading}>
              <FaPaperPlane aria-hidden="true" />
              <span>Send</span>
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};

export default AIAssistantChat;
