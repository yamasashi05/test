import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { FaArrowUp, FaPaperclip, FaTimes } from 'react-icons/fa';
import api from '../api';

const MAX_FILES = 5;
const MAX_FILE_SIZE = 15 * 1024 * 1024; // 15 MB
const STORAGE_KEY = 'oa-assistant-chat-state';

const DEFAULT_SCOPES = {
  includeSiteMap: true,
  includeDatabase: true,
  includeDocs: true,
};

const INTRO_MESSAGE =
  'Hi! I am OA Assistant. I can analyze data from across the OA workspace, including live pages, documentation, and the connected database. Ask me anything or drop files for deeper analysis.';

const createAssistantIntroMessage = () => ({
  id: `assistant-intro-${Date.now()}-${Math.random().toString(16).slice(2, 8)}`,
  role: 'assistant',
  content: INTRO_MESSAGE,
});

const formatBytes = (bytes) => {
  if (!Number.isFinite(bytes)) return '0 B';
  if (bytes === 0) return '0 B';
  const units = ['B', 'KB', 'MB', 'GB'];
  const index = Math.min(Math.floor(Math.log(bytes) / Math.log(1024)), units.length - 1);
  return `${(bytes / 1024 ** index).toFixed(index === 0 ? 0 : 1)} ${units[index]}`;
};

const truncate = (value, maxLength = 60) => {
  if (!value) return '';
  if (value.length <= maxLength) return value;
  return `${value.slice(0, maxLength)}…`;
};

const buildConversationTitle = (text) => {
  const trimmed = text.trim();
  if (!trimmed) return 'New conversation';
  return truncate(trimmed, 50);
};

const reorderByUpdatedAt = (items) =>
  items
    .slice()
    .sort((a, b) => (b.updatedAt || 0) - (a.updatedAt || 0));

const createConversation = (overrides = {}) => ({
  id: `conversation-${Date.now()}-${Math.random().toString(16).slice(2, 8)}`,
  title: 'New conversation',
  messages: [createAssistantIntroMessage()],
  createdAt: Date.now(),
  updatedAt: Date.now(),
  ...overrides,
});

const loadInitialState = () => {
  const fallbackConversation = createConversation();
  const fallbackState = {
    conversations: [fallbackConversation],
    activeId: fallbackConversation.id,
  };

  if (typeof window === 'undefined') {
    return fallbackState;
  }

  try {
    const storedRaw = window.localStorage.getItem(STORAGE_KEY);
    if (!storedRaw) {
      return fallbackState;
    }

    const parsed = JSON.parse(storedRaw);
    if (!parsed || !Array.isArray(parsed.conversations)) {
      return fallbackState;
    }

    const sanitizedConversations = parsed.conversations.map((conversation) => {
      const ensuredMessages = Array.isArray(conversation.messages) && conversation.messages.length
        ? conversation.messages
        : [createAssistantIntroMessage()];

      return {
        ...createConversation({ messages: [] }),
        ...conversation,
        id:
          conversation.id ||
          `conversation-${Date.now()}-${Math.random().toString(16).slice(2, 8)}`,
        title: conversation.title || 'New conversation',
        messages: ensuredMessages,
        createdAt: conversation.createdAt || Date.now(),
        updatedAt: conversation.updatedAt || conversation.createdAt || Date.now(),
      };
    });

    const ordered = reorderByUpdatedAt(sanitizedConversations);
    const requestedActiveId = parsed.activeId;
    const activeId = ordered.some((conversation) => conversation.id === requestedActiveId)
      ? requestedActiveId
      : ordered[0]?.id;

    if (!ordered.length) {
      return fallbackState;
    }

    return {
      conversations: ordered,
      activeId: activeId || ordered[0].id,
    };
  } catch (error) {
    return fallbackState;
  }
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
  const initialStateRef = useRef(null);
  if (!initialStateRef.current) {
    initialStateRef.current = loadInitialState();
  }

  const [conversations, setConversations] = useState(() => initialStateRef.current.conversations);
  const [activeConversationId, setActiveConversationId] = useState(
    () => initialStateRef.current.activeId,
  );
  const [drafts, setDrafts] = useState({});
  const [pendingFilesByConversation, setPendingFilesByConversation] = useState({});
  const [loadingConversationId, setLoadingConversationId] = useState(null);
  const [scopes, setScopes] = useState(DEFAULT_SCOPES);
  const [formError, setFormError] = useState('');
  const [sidebarTab, setSidebarTab] = useState('history');

  const messageListRef = useRef(null);
  const fileInputRef = useRef(null);

  const activeConversation = useMemo(() => {
    if (!activeConversationId) {
      return conversations[0];
    }
    return conversations.find((conversation) => conversation.id === activeConversationId) || conversations[0];
  }, [activeConversationId, conversations]);

  const messages = activeConversation?.messages || [];
  const inputValue = activeConversation ? drafts[activeConversation.id] || '' : '';
  const pendingFiles = activeConversation
    ? pendingFilesByConversation[activeConversation.id] || []
    : [];
  const isActiveConversationLoading = activeConversation
    ? loadingConversationId === activeConversation.id
    : false;

  useEffect(() => {
    if (typeof window === 'undefined') {
      return;
    }

    window.localStorage.setItem(
      STORAGE_KEY,
      JSON.stringify({
        conversations,
        activeId: activeConversation?.id || null,
      }),
    );
  }, [conversations, activeConversation]);

  useEffect(() => {
    if (!activeConversation && conversations.length) {
      setActiveConversationId(conversations[0].id);
    }
  }, [activeConversation, conversations]);

  useEffect(() => {
    if (messageListRef.current) {
      messageListRef.current.scrollTop = messageListRef.current.scrollHeight;
    }
  }, [messages, isActiveConversationLoading]);

  useEffect(() => {
    if (formError && (inputValue.trim().length > 0 || pendingFiles.length > 0)) {
      setFormError('');
    }
  }, [formError, inputValue, pendingFiles]);

  useEffect(() => {
    if (fileInputRef.current) {
      fileInputRef.current.value = '';
    }
  }, [activeConversationId]);

  useEffect(() => {
    setFormError('');
  }, [activeConversationId]);

  const canSubmit = useMemo(() => {
    return inputValue.trim().length > 0 || pendingFiles.length > 0;
  }, [inputValue, pendingFiles]);

  const setDraftForConversation = useCallback((conversationId, value) => {
    setDrafts((prev) => {
      const next = { ...prev };
      if (!value) {
        delete next[conversationId];
      } else {
        next[conversationId] = value;
      }
      return next;
    });
  }, []);

  const setPendingFilesForConversation = useCallback((conversationId, valueOrUpdater) => {
    setPendingFilesByConversation((prev) => {
      const current = prev[conversationId] || [];
      const next =
        typeof valueOrUpdater === 'function' ? valueOrUpdater(current) : valueOrUpdater;
      const updated = { ...prev };

      if (!next || !next.length) {
        delete updated[conversationId];
      } else {
        updated[conversationId] = next;
      }

      return updated;
    });
  }, []);

  const applyConversationUpdate = useCallback((conversationId, derive) => {
    setConversations((prev) => {
      let updatedConversation = false;
      const mapped = prev.map((conversation) => {
        if (conversation.id !== conversationId) {
          return conversation;
        }

        updatedConversation = true;
        const overrides = derive(conversation) || {};
        return {
          ...conversation,
          ...overrides,
          updatedAt: Date.now(),
        };
      });

      if (!updatedConversation) {
        return prev;
      }

      return reorderByUpdatedAt(mapped);
    });
  }, []);

  const handleScopeChange = (event) => {
    const { name, checked } = event.target;
    setScopes((prev) => ({ ...prev, [name]: checked }));
  };

  const handleFileSelection = (event) => {
    if (!activeConversation) {
      return;
    }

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

    setPendingFilesForConversation(activeConversation.id, updated);
    if (fileInputRef.current) {
      fileInputRef.current.value = '';
    }
  };

  const handleRemoveFile = useCallback(
    (name) => {
      if (!activeConversation) return;
      setPendingFilesForConversation(activeConversation.id, (current) =>
        current.filter((file) => file.name !== name),
      );
    },
    [activeConversation, setPendingFilesForConversation],
  );

  const handleSelectConversation = useCallback((conversationId) => {
    setActiveConversationId(conversationId);
    setSidebarTab('conversation');
  }, []);

  const handleStartNewConversation = useCallback(() => {
    const conversation = createConversation();
    setConversations((prev) => reorderByUpdatedAt([conversation, ...prev]));
    setActiveConversationId(conversation.id);
    setSidebarTab('conversation');
  }, []);

  const handleSubmit = async (event) => {
    event.preventDefault();
    if (!activeConversation) {
      return;
    }

    if (!canSubmit || isActiveConversationLoading) {
      setFormError('Ask a question or attach a file to continue.');
      return;
    }

    setFormError('');
    const conversationId = activeConversation.id;
    const question =
      inputValue.trim() || 'Analyze the uploaded files and summarize key findings.';
    const attachmentsMeta = pendingFiles.map(buildAttachmentPreview);
    const userMessage = {
      id: `user-${Date.now()}`,
      role: 'user',
      content: question,
      attachments: attachmentsMeta,
      scopes,
    };

    applyConversationUpdate(conversationId, (conversation) => {
      const hasUserMessage = conversation.messages.some((message) => message.role === 'user');
      const nextTitle = hasUserMessage ? conversation.title : buildConversationTitle(question);
      return {
        messages: [...conversation.messages, userMessage],
        title: nextTitle,
      };
    });

    setLoadingConversationId(conversationId);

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

      applyConversationUpdate(conversationId, (conversation) => ({
        messages: [...conversation.messages, assistantMessage],
      }));

      setDraftForConversation(conversationId, '');
      setPendingFilesForConversation(conversationId, []);
      if (fileInputRef.current) {
        fileInputRef.current.value = '';
      }
    } catch (error) {
      const message = extractErrorMessage(error);
      applyConversationUpdate(conversationId, (conversation) => ({
        messages: [
          ...conversation.messages,
          {
            id: `assistant-error-${Date.now()}`,
            role: 'assistant',
            content: `I could not complete that request: ${message}`,
          },
        ],
      }));
    } finally {
      setLoadingConversationId((current) => (current === conversationId ? null : current));
    }
  };

  return (
    <div className="ai-assistant-overlay" role="dialog" aria-modal="true" aria-label="OA Assistant chat panel">
      <div className="ai-assistant-panel">
        <header className="ai-assistant-header">
          <div>
            <p className="ai-assistant-header__eyebrow">OA Assistant</p>
            <h3 className="ai-assistant-header__title">Workspace AI</h3>
          </div>
          <button type="button" className="ai-assistant-header__close" onClick={onClose} aria-label="Close assistant">
            <FaTimes />
          </button>
        </header>

        <div className="ai-assistant-body">
          <aside className="ai-assistant-sidebar">
            <div className="ai-assistant-sidebar__tabs" role="tablist" aria-label="Assistant views">
              <button
                type="button"
                role="tab"
                className={`ai-assistant-sidebar__tab${sidebarTab === 'history' ? ' ai-assistant-sidebar__tab--active' : ''}`}
                aria-selected={sidebarTab === 'history'}
                onClick={() => setSidebarTab('history')}
              >
                Chat history
              </button>
              <button
                type="button"
                role="tab"
                className={`ai-assistant-sidebar__tab${sidebarTab === 'conversation' ? ' ai-assistant-sidebar__tab--active' : ''}`}
                aria-selected={sidebarTab === 'conversation'}
                onClick={() => setSidebarTab('conversation')}
              >
                Open conversation
              </button>
            </div>

            <div className="ai-assistant-sidebar__content" role="tabpanel">
              {sidebarTab === 'history' ? (
                <>
                  <button type="button" className="ai-assistant-sidebar__new" onClick={handleStartNewConversation}>
                    Start new chat
                  </button>
                  {conversations.length ? (
                    <ul className="ai-assistant-conversation-list">
                      {conversations.map((conversation) => {
                        const lastMessage = conversation.messages?.length
                          ? conversation.messages[conversation.messages.length - 1]
                          : null;
                        const preview = lastMessage?.content || 'Ask your first question to get started.';
                        const isActive = activeConversation?.id === conversation.id;

                        return (
                          <li
                            key={conversation.id}
                            className={
                              isActive
                                ? 'ai-assistant-conversation ai-assistant-conversation--active'
                                : 'ai-assistant-conversation'
                            }
                          >
                            <button type="button" onClick={() => handleSelectConversation(conversation.id)}>
                              <span className="ai-assistant-conversation__title">{conversation.title}</span>
                              <span className="ai-assistant-conversation__meta">
                                {new Date(conversation.updatedAt).toLocaleString()}
                              </span>
                              <span className="ai-assistant-conversation__preview">{truncate(preview, 70)}</span>
                            </button>
                          </li>
                        );
                      })}
                    </ul>
                  ) : (
                    <p className="ai-assistant-sidebar__empty">No previous conversations yet.</p>
                  )}
                </>
              ) : (
                <div className="ai-assistant-conversation-summary">
                  {activeConversation ? (
                    <>
                      <h4>Currently open</h4>
                      <p className="ai-assistant-conversation-summary__title">{activeConversation.title}</p>
                      <p className="ai-assistant-conversation-summary__meta">
                        Started {new Date(activeConversation.createdAt).toLocaleString()}
                      </p>
                      <p className="ai-assistant-conversation-summary__meta">
                        Last updated {new Date(activeConversation.updatedAt).toLocaleString()}
                      </p>
                      <button
                        type="button"
                        className="ai-assistant-sidebar__new ai-assistant-sidebar__new--inline"
                        onClick={handleStartNewConversation}
                      >
                        Start another chat
                      </button>
                    </>
                  ) : (
                    <p className="ai-assistant-sidebar__empty">Select a conversation to begin.</p>
                  )}
                </div>
              )}
            </div>
          </aside>

          <div className="ai-assistant-main">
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
                              {source.path
                                ? `${source.type}: ${source.path}`
                                : source.table
                                ? `${source.type}: ${source.table}`
                                : source.message || source.type}
                            </li>
                          ))}
                        </ul>
                      </details>
                    ) : null}
                  </div>
                </article>
              ))}
              {isActiveConversationLoading && (
                <div className="ai-assistant-typing">Analyzing data across the workspace…</div>
              )}
            </div>

            <form className="ai-assistant-form" onSubmit={handleSubmit}>
              <input
                ref={fileInputRef}
                id="assistant-file-input"
                type="file"
                multiple
                onChange={handleFileSelection}
                aria-label="Upload files for the assistant"
                className="ai-assistant-form__file-input"
              />

              {pendingFiles.length > 0 && (
                <div className="ai-assistant-attachment-chips">
                  {pendingFiles.map((file) => (
                    <span key={file.name} className="ai-assistant-attachment-chip">
                      <span className="ai-assistant-attachment-chip__name">{file.name}</span>
                      <span className="ai-assistant-attachment-chip__meta">{formatBytes(file.size)}</span>
                      <button
                        type="button"
                        onClick={() => handleRemoveFile(file.name)}
                        aria-label={`Remove ${file.name}`}
                      >
                        ×
                      </button>
                    </span>
                  ))}
                </div>
              )}

              {formError && <p className="ai-assistant-error" role="alert">{formError}</p>}

              <div className="ai-assistant-input-row">
                <button
                  type="button"
                  className="ai-assistant-input__action"
                  onClick={() => fileInputRef.current && fileInputRef.current.click()}
                  aria-label="Upload files for the assistant"
                >
                  <FaPaperclip aria-hidden="true" />
                </button>
                <textarea
                  value={inputValue}
                  onChange={(event) =>
                    activeConversation && setDraftForConversation(activeConversation.id, event.target.value)
                  }
                  placeholder="Ask anything"
                  rows={1}
                  disabled={!activeConversation}
                />
                <button
                  type="submit"
                  className="ai-assistant-input__send"
                  disabled={!activeConversation || !canSubmit || isActiveConversationLoading}
                  aria-label="Send message"
                >
                  <FaArrowUp aria-hidden="true" />
                </button>
              </div>
            </form>
          </div>
        </div>
      </div>
    </div>
  );
};

export default AIAssistantChat;
