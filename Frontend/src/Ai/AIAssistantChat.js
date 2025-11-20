import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  FaArrowUp,
  FaDownload,
  FaPaperclip,
  FaPlus,
  FaSearch,
  FaTimes,
  FaTrash,
  FaExpand,
  FaHistory,
} from 'react-icons/fa';
import axios from 'axios';

const MAX_FILES = 100;
const MAX_FILE_SIZE = 100 * 1024 * 1024; // 100 MB
const STORAGE_KEY = 'oa-assistant-chat-state';

const getAuthHeaders = () => ({
    headers: { Authorization: `Bearer ${localStorage.getItem('token')}` }
  });

const DEFAULT_SCOPES = {
  includeSiteMap: true,
  includeDatabase: true,
  includeDocs: true,
};

const INTRO_MESSAGE =
  'Hi! I am OA Assistant. I can analyze data from across the OA workspace. Ask me anything or drop files for deeper analysis.';

const createAssistantIntroMessage = () => ({
  id: `assistant-intro-${Date.now()}-${Math.random().toString(16).slice(2, 8)}`,
  role: 'assistant',
  content: INTRO_MESSAGE,
  createdAt: Date.now(),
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

const parseServerTimestamp = (value) => {
  if (typeof value === 'number' && Number.isFinite(value)) {
    return value;
  }
  if (!value) {
    return Date.now();
  }
  const parsed = Date.parse(value);
  return Number.isNaN(parsed) ? Date.now() : parsed;
};

const mapServerMessage = (message) => {
  if (!message) {
    return {
      id: `message-${Date.now()}`,
      role: 'assistant',
      content: '',
      attachments: [],
      sources: [],
      createdAt: Date.now(),
    };
  }
  const createdAt = parseServerTimestamp(message.createdAt);
  return {
    id:
      message.id !== undefined && message.id !== null
        ? `server-message-${message.id}`
        : `message-${Date.now()}`,
    serverId: message.id ?? null,
    role: message.role || 'assistant',
    content: message.content || '',
    attachments: Array.isArray(message.attachments) ? message.attachments : [],
    scopes: message.scopes || undefined,
    sources: Array.isArray(message.sources) ? message.sources : [],
    context: message.meta?.context,
    createdAt,
    language: message.language || 'en',
  };
};

const mapServerConversation = (conversation) => {
  if (!conversation) {
    return {
      id: `conversation-${Date.now()}-${Math.random().toString(16).slice(2, 8)}`,
      serverId: null,
      title: 'New conversation',
      messages: [createAssistantIntroMessage()],
      createdAt: Date.now(),
      updatedAt: Date.now(),
    };
  }

  const createdAt = parseServerTimestamp(conversation.createdAt);
  const updatedAt = parseServerTimestamp(conversation.updatedAt);
  const messages = Array.isArray(conversation.messages)
    ? conversation.messages.map(mapServerMessage)
    : [];

  return {
    id: `server-conversation-${conversation.id}`,
    serverId: conversation.id,
    title: conversation.title || 'New conversation',
    messages: messages.length ? messages : [createAssistantIntroMessage()],
    createdAt,
    updatedAt,
  };
};

const reorderByUpdatedAt = (items) =>
  items
    .slice()
    .sort((a, b) => (b.updatedAt || 0) - (a.updatedAt || 0));

const createConversation = (overrides = {}) => ({
  id: `conversation-${Date.now()}-${Math.random().toString(16).slice(2, 8)}`,
  serverId: null,
  title: 'New conversation',
  messages: [createAssistantIntroMessage()],
  createdAt: Date.now(),
  updatedAt: Date.now(),
  ...overrides,
});

const DAY_IN_MS = 24 * 60 * 60 * 1000;

const getDayStart = (timestamp) => {
  const date = new Date(timestamp || Date.now());
  const start = new Date(date.getFullYear(), date.getMonth(), date.getDate());
  return start.getTime();
};

const formatConversationDay = (timestamp) => {
  const input = timestamp || Date.now();
  const dayStart = getDayStart(input);
  const todayStart = getDayStart(Date.now());
  const diffDays = Math.floor((todayStart - dayStart) / DAY_IN_MS);

  if (diffDays <= 0) {
    return 'Today';
  }
  if (diffDays === 1) {
    return 'Yesterday';
  }
  if (diffDays < 7) {
    return new Date(input).toLocaleDateString(undefined, { weekday: 'long' });
  }

  return new Date(input).toLocaleDateString(undefined, {
    month: 'long',
    day: 'numeric',
    year: new Date(input).getFullYear() !== new Date().getFullYear() ? 'numeric' : undefined,
  });
};

const formatConversationTime = (timestamp) => {
  return new Date(timestamp || Date.now()).toLocaleTimeString(undefined, {
    hour: 'numeric',
    minute: '2-digit',
  });
};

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

const AIAssistantChat = ({ onClose, variant = 'overlay' }) => {
  const initialStateRef = useRef(null);
  if (!initialStateRef.current) {
    initialStateRef.current = loadInitialState();
  }

  const navigate = useNavigate();
  const isOverlay = variant !== 'page';
  const [conversations, setConversations] = useState(() => initialStateRef.current.conversations);
  const [activeConversationId, setActiveConversationId] = useState(
    () => initialStateRef.current.activeId,
  );
  const [drafts, setDrafts] = useState({});
  const [pendingFilesByConversation, setPendingFilesByConversation] = useState({});
  const [loadingConversationId, setLoadingConversationId] = useState(null);
  const [scopes, setScopes] = useState(DEFAULT_SCOPES);
  const [formError, setFormError] = useState('');
  const [historySearch, setHistorySearch] = useState('');
  const [historyTab, setHistoryTab] = useState('chats');
  const [isHistoryOpen, setIsHistoryOpen] = useState(false);
  const [historyError, setHistoryError] = useState('');
  const [isHistorySyncing, setIsHistorySyncing] = useState(false);

  const messageListRef = useRef(null);
  const fileInputRef = useRef(null);
  const formRef = useRef(null);
  const textareaRef = useRef(null);
  const historyPanelRef = useRef(null);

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
    let isCancelled = false;

    const loadHistory = async () => {
      setIsHistorySyncing(true);
      setHistoryError('');
      try {
        const response = await axios.get('/api/assistant/history', getAuthHeaders());
        if (isCancelled) {
          return;
        }
        const apiConversations = Array.isArray(response?.data?.conversations)
          ? response.data.conversations.map(mapServerConversation)
          : [];

        if (apiConversations.length) {
          const ordered = reorderByUpdatedAt(apiConversations);
          setConversations(ordered);
          setActiveConversationId((current) => {
            if (current && ordered.some((conversation) => conversation.id === current)) {
              return current;
            }
            return ordered[0]?.id || null;
          });
        } else {
          setConversations((prev) => {
            if (prev.length) {
              return prev;
            }
            const fallbackConversation = createConversation();
            setActiveConversationId(fallbackConversation.id);
            return [fallbackConversation];
          });
        }
      } catch (error) {
        if (!isCancelled) {
          setHistoryError(extractErrorMessage(error));
        }
      } finally {
        if (!isCancelled) {
          setIsHistorySyncing(false);
        }
      }
    };

    loadHistory();

    return () => {
      isCancelled = true;
    };
  }, []);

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
    if (!isHistoryOpen) {
      return undefined;
    }

    const handleKeyDown = (event) => {
      if (event.key === 'Escape') {
        setIsHistoryOpen(false);
      }
    };

    window.addEventListener('keydown', handleKeyDown);

    const panelNode = historyPanelRef.current;
    if (panelNode) {
      panelNode.focus({ preventScroll: true });
    }

    return () => {
      window.removeEventListener('keydown', handleKeyDown);
    };
  }, [isHistoryOpen]);

  useEffect(() => {
    setFormError('');
  }, [activeConversationId]);

  useEffect(() => {
    if (!textareaRef.current) {
      return;
    }

    const element = textareaRef.current;
    const styles = getComputedStyle(element);
    const fontSize = parseFloat(styles.fontSize) || 16;
    const maxHeight = parseFloat(styles.maxHeight) || fontSize * 8;
    const minHeight = parseFloat(styles.minHeight) || fontSize * 1.9;

    element.style.height = 'auto';
    const nextHeight = Math.min(Math.max(element.scrollHeight, minHeight), maxHeight);
    element.style.height = `${nextHeight}px`;
  }, [inputValue, activeConversationId]);

  const canSubmit = useMemo(() => {
    return inputValue.trim().length > 0 || pendingFiles.length > 0;
  }, [inputValue, pendingFiles]);

  const filteredConversations = useMemo(() => {
    const query = historySearch.trim().toLowerCase();
    if (!query) {
      return reorderByUpdatedAt(conversations);
    }

    return reorderByUpdatedAt(
      conversations.filter((conversation) => {
        const title = (conversation.title || '').toLowerCase();
        if (title.includes(query)) {
          return true;
        }

        const lastMessage = conversation.messages?.length
          ? conversation.messages[conversation.messages.length - 1]
          : null;
        const preview = (lastMessage?.content || '').toLowerCase();

        return preview.includes(query);
      }),
    );
  }, [conversations, historySearch]);

  const conversationSections = useMemo(() => {
    const grouped = new Map();

    filteredConversations.forEach((conversation) => {
      const timestamp = conversation.updatedAt || conversation.createdAt || Date.now();
      const dayStart = getDayStart(timestamp);
      const existing = grouped.get(dayStart);

      if (!existing) {
        grouped.set(dayStart, {
          label: formatConversationDay(timestamp),
          sortKey: dayStart,
          items: [conversation],
        });
      } else {
        existing.items.push(conversation);
      }
    });

    return Array.from(grouped.values())
      .sort((a, b) => b.sortKey - a.sortKey)
      .map((section) => ({
        ...section,
        items: section.items
          .slice()
          .sort((a, b) => (b.updatedAt || b.createdAt || 0) - (a.updatedAt || a.createdAt || 0)),
      }));
  }, [filteredConversations]);

  const fileHistory = useMemo(() => {
    const uploads = [];
    const downloads = [];
    const query = historySearch.trim().toLowerCase();

    conversations.forEach((conversation) => {
      const conversationTitle = conversation.title || 'New conversation';
      conversation.messages?.forEach((message, messageIndex) => {
        if (!message.attachments || !message.attachments.length) {
          return;
        }

        const timestamp = message.createdAt || conversation.updatedAt || conversation.createdAt || Date.now();

        message.attachments.forEach((attachment, attachmentIndex) => {
          const entry = {
            id: `${conversation.id}-${message.id || messageIndex}-${attachmentIndex}`,
            name: attachment.name || `Attachment ${attachmentIndex + 1}`,
            size: attachment.size,
            url: attachment.url,
            conversationId: conversation.id,
            conversationTitle,
            timestamp,
          };

          if (message.role === 'assistant') {
            downloads.push(entry);
          } else {
            uploads.push(entry);
          }
        });
      });
    });

    const filterAndSort = (items) =>
      items
        .filter((item) => {
          if (!query) return true;
          return (
            (item.name || '').toLowerCase().includes(query) ||
            (item.conversationTitle || '').toLowerCase().includes(query)
          );
        })
        .sort((a, b) => (b.timestamp || 0) - (a.timestamp || 0));

    return {
      uploads: filterAndSort(uploads),
      downloads: filterAndSort(downloads),
    };
  }, [conversations, historySearch]);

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
  }, []);

  const handleStartNewConversation = useCallback(() => {
    const conversation = createConversation();
    setConversations((prev) => reorderByUpdatedAt([conversation, ...prev]));
    setActiveConversationId(conversation.id);
  }, []);

  const handleOpenAssistantPage = useCallback(() => {
    if (onClose) {
      onClose();
    }
    navigate('/ai-assistant');
  }, [navigate, onClose]);

  const handleTextareaKeyDown = useCallback(
    (event) => {
      if (
        event.key === 'Enter' &&
        !event.shiftKey &&
        !event.altKey &&
        !event.ctrlKey &&
        !event.metaKey &&
        !event.nativeEvent.isComposing
      ) {
        if (!activeConversation || !canSubmit || isActiveConversationLoading) {
          return;
        }

        event.preventDefault();
        if (formRef.current) {
          if (typeof formRef.current.requestSubmit === 'function') {
            formRef.current.requestSubmit();
          } else {
            formRef.current.dispatchEvent(new Event('submit', { cancelable: true, bubbles: true }));
          }
        }
      }
    },
    [activeConversation, canSubmit, isActiveConversationLoading],
  );

  const handleDeleteConversation = useCallback(
    async (conversationId) => {
      const targetConversation = conversations.find((conversation) => conversation.id === conversationId);
      if (targetConversation?.serverId) {
        try {
          await axios.delete(`/api/assistant/conversations/${targetConversation.serverId}`, getAuthHeaders());
        } catch (error) {
          setFormError(extractErrorMessage(error));
          return;
        }
      }

      setConversations((prev) => {
        const filtered = prev.filter((conversation) => conversation.id !== conversationId);
        let nextConversations = filtered;
        let nextActiveId = activeConversationId;

        if (!filtered.length) {
          const fallbackConversation = createConversation();
          nextConversations = [fallbackConversation];
          nextActiveId = fallbackConversation.id;
        } else {
          nextConversations = reorderByUpdatedAt(filtered);

          if (
            conversationId === activeConversationId ||
            !nextConversations.some((conversation) => conversation.id === nextActiveId)
          ) {
            nextActiveId = nextConversations[0]?.id || null;
          }
        }

        setActiveConversationId(nextActiveId);
        setDrafts((current) => {
          if (!current[conversationId]) {
            return current;
          }
          const updated = { ...current };
          delete updated[conversationId];
          return updated;
        });

        setPendingFilesByConversation((current) => {
          if (!current[conversationId]) {
            return current;
          }
          const updated = { ...current };
          delete updated[conversationId];
          return updated;
        });

        setLoadingConversationId((current) => (current === conversationId ? null : current));

        return nextConversations;
      });
    },
    [activeConversationId, conversations],
  );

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
    const serverConversationId = activeConversation.serverId;
    const question =
      inputValue.trim() || 'Analyze the uploaded files and summarize key findings.';
    const attachmentsMeta = pendingFiles.map(buildAttachmentPreview);
    const userMessage = {
      id: `user-${Date.now()}`,
      serverId: null,
      role: 'user',
      content: question,
      attachments: attachmentsMeta,
      scopes,
      createdAt: Date.now(),
    };

    applyConversationUpdate(conversationId, (conversation) => {
      const hasUserMessage = conversation.messages.some((message) => message.role === 'user');
      const nextTitle = hasUserMessage ? conversation.title : buildConversationTitle(question);
      return {
        serverId: conversation.serverId || serverConversationId || null,
        messages: [...conversation.messages, userMessage],
        title: nextTitle,
      };
    });

    setLoadingConversationId(conversationId);

    // Clear input and attachments immediately after sending
    setDraftForConversation(conversationId, '');
    setPendingFilesForConversation(conversationId, []);
    if (fileInputRef.current) {
      fileInputRef.current.value = '';
    }

    try {
      const formData = new FormData();
      formData.append('question', question);
      formData.append('contextOptions', JSON.stringify(scopes));
      if (serverConversationId) {
        formData.append('conversationId', serverConversationId);
      }
      pendingFiles.forEach((file) => {
        formData.append('files', file);
      });

      const response = await axios.post('/api/assistant/query', formData, getAuthHeaders());

      const payload = response?.data?.data || {};
      const conversationMeta = payload.conversation || {};
      const userServerMessage = payload.messages?.user || null;
      const assistantServerMessage = payload.messages?.assistant || null;
      const assistantMessage = {
        id:
          assistantServerMessage?.id !== undefined && assistantServerMessage?.id !== null
            ? `assistant-${assistantServerMessage.id}`
            : `assistant-${Date.now()}`,
        serverId: assistantServerMessage?.id ?? null,
        role: 'assistant',
        content: payload.answer || 'I was not able to generate an answer.',
        context: payload.context,
        sources: payload.sources || [],
        attachments: payload.attachments || [],
        createdAt: assistantServerMessage?.createdAt
          ? parseServerTimestamp(assistantServerMessage.createdAt)
          : Date.now(),
      };

      applyConversationUpdate(conversationId, (conversation) => {
        const hasUserMessage = conversation.messages.some((message) => message.role === 'user');
        const fallbackTitle = hasUserMessage ? conversation.title : buildConversationTitle(question);
        const mappedMessages = conversation.messages.map((message) => {
          if (message.id !== userMessage.id) {
            return message;
          }
          return {
            ...message,
            serverId: userServerMessage?.id ?? message.serverId ?? null,
            createdAt: userServerMessage?.createdAt
              ? parseServerTimestamp(userServerMessage.createdAt)
              : message.createdAt,
          };
        });

        return {
          serverId: conversationMeta?.id ?? conversation.serverId ?? null,
          title: conversationMeta?.title || fallbackTitle,
          createdAt: conversationMeta?.createdAt
            ? parseServerTimestamp(conversationMeta.createdAt)
            : conversation.createdAt,
          updatedAt: conversationMeta?.updatedAt
            ? parseServerTimestamp(conversationMeta.updatedAt)
            : Date.now(),
          messages: [...mappedMessages, assistantMessage],
        };
      });

      // no-op: already cleared optimistically above
    } catch (error) {
      const message = extractErrorMessage(error);
      applyConversationUpdate(conversationId, (conversation) => ({
        messages: [
          ...conversation.messages,
          {
            id: `assistant-error-${Date.now()}`,
            role: 'assistant',
            content: `I could not complete that request: ${message}`,
            createdAt: Date.now(),
          },
        ],
      }));
    } finally {
      setLoadingConversationId((current) => (current === conversationId ? null : current));
    }
  };

  const wrapperClassName = isOverlay ? 'ai-assistant-overlay' : 'ai-assistant-page-wrapper';
  const panelClassName = isOverlay ? 'ai-assistant-panel' : 'ai-assistant-panel ai-assistant-panel--page';
  const wrapperProps = isOverlay
    ? { role: 'dialog', 'aria-modal': 'true', 'aria-label': 'OA Assistant chat panel' }
    : { role: 'region', 'aria-label': 'OA Assistant chat panel' };

  return (
    <div className={wrapperClassName} {...wrapperProps}>
      <div className={panelClassName}>
        <header className="ai-assistant-header">
          <div>
            <p className="ai-assistant-header__eyebrow">OA Assistant</p>
            <h3 className="ai-assistant-header__title">Workspace AI</h3>
          </div>

          

        <div className="ai-assistant-header__actions">
          <button
            type="button"
            className="ai-assistant-sidebar__icon-button"
            onClick={handleStartNewConversation}
            title="Start a new chat"
          >
            <FaPlus aria-hidden="true" />

          </button>
          <div className="ai-assistant-history-toggle">
            <button
              type="button"
              className="ai-assistant-history-toggle__button"
              onClick={() => setIsHistoryOpen(true)}
              aria-expanded={isHistoryOpen ? 'true' : 'false'}
              aria-controls="assistant-history-drawer"
            >
              <FaHistory aria-hidden="true" />
            </button>
          </div>
          
          {isOverlay && (
            <button
              type="button"
              className="ai-assistant-header__open"
              onClick={handleOpenAssistantPage}
              aria-label="Open conversation in full page"
            >
              <FaExpand aria-hidden="true" />

            </button>
          )}
            {onClose && (
              <button type="button" className="ai-assistant-header__close" onClick={onClose} aria-label="Close assistant">
                <FaTimes />
              </button>
            )}
          </div>
        </header>

        {isHistoryOpen && (
          <div className="ai-assistant-history-drawer">
            <div
              className="ai-assistant-history-drawer__backdrop"
              role="presentation"
              onClick={() => setIsHistoryOpen(false)}
            />
            <aside
              id="assistant-history-drawer"
              className="ai-assistant-history-drawer__panel"
              role="dialog"
              aria-modal="true"
              aria-labelledby="assistant-history-title"
              ref={historyPanelRef}
              tabIndex={-1}
            >
              <div className="ai-assistant-history-drawer__header">
                <div>
                  <p className="ai-assistant-history__eyebrow">Workspace</p>
                  <h4 id="assistant-history-title" className="ai-assistant-history__title">
                    History
                  </h4>
                </div>
                <button
                  type="button"
                  className="ai-assistant-history-drawer__close"
                  onClick={() => setIsHistoryOpen(false)}
                  aria-label="Close history"
                >
                  <FaTimes aria-hidden="true" />
                </button>
              </div>

              <div className="ai-assistant-history-drawer__controls">
                <div className="ai-assistant-history__tabs" role="tablist" aria-label="Assistant history views">
                  <button
                    type="button"
                    role="tab"
                    aria-selected={historyTab === 'chats'}
                    className={
                      historyTab === 'chats'
                        ? 'ai-assistant-history__tab ai-assistant-history__tab--active'
                        : 'ai-assistant-history__tab'
                    }
                    onClick={() => setHistoryTab('chats')}
                    id="assistant-history-tab-chats"
                    aria-controls="assistant-history-panel-chats"
                  >
                    Chats
                  </button>
                  <button
                    type="button"
                    role="tab"
                    aria-selected={historyTab === 'files'}
                    className={
                      historyTab === 'files'
                        ? 'ai-assistant-history__tab ai-assistant-history__tab--active'
                        : 'ai-assistant-history__tab'
                    }
                    onClick={() => setHistoryTab('files')}
                    id="assistant-history-tab-files"
                    aria-controls="assistant-history-panel-files"
                  >
                    Files
                  </button>
                </div>

                <label className="ai-assistant-history__search">
                  <FaSearch aria-hidden="true" />
                  <span className="visually-hidden">
                    {historyTab === 'chats' ? 'Search chat history' : 'Search files'}
                  </span>
                  <input
                    type="search"
                    value={historySearch}
                    onChange={(event) => setHistorySearch(event.target.value)}
                    placeholder={historyTab === 'chats' ? 'Search conversations' : 'Search files'}
                  />
                </label>
              </div>

              {historyError && (
                <p className="ai-assistant-error ai-assistant-history__error" role="alert">
                  {historyError}
                </p>
              )}
              {!historyError && isHistorySyncing && (
                <p className="ai-assistant-history__status">Syncing chat history…</p>
              )}

              <div className="ai-assistant-history-drawer__body">
                <div
                  className="ai-assistant-sidebar__content"
                  role="tabpanel"
                  id="assistant-history-panel-chats"
                  aria-labelledby="assistant-history-tab-chats"
                  hidden={historyTab !== 'chats'}
                >
                  {conversationSections.length ? (
                    conversationSections.map((section) => (
                      <div key={section.sortKey} className="ai-assistant-history__group">
                        <p className="ai-assistant-history__day-label">{section.label}</p>
                        <ul className="ai-assistant-history__list">
                          {section.items.map((conversation) => {
                            const lastMessage = conversation.messages?.length
                              ? conversation.messages[conversation.messages.length - 1]
                              : null;
                            const preview = lastMessage?.content || 'Ask your first question to get started.';
                            const isActive = activeConversation?.id === conversation.id;
                            const timestamp = conversation.updatedAt || conversation.createdAt || Date.now();

                            return (
                              <li
                                key={conversation.id}
                                className={
                                  isActive
                                    ? 'ai-assistant-history__item ai-assistant-history__item--active'
                                    : 'ai-assistant-history__item'
                                }
                              >
                                <div className="ai-assistant-history__item-row">
                                  <button
                                    type="button"
                                    className="ai-assistant-history__item-trigger"
                                    onClick={() => {
                                      handleSelectConversation(conversation.id);
                                      setIsHistoryOpen(false);
                                    }}
                                    aria-current={isActive ? 'true' : undefined}
                                  >
                                    <div className="ai-assistant-history__item-title-row">
                                      <span className="ai-assistant-history__item-title">{conversation.title}</span>
                                      <span className="ai-assistant-history__item-meta">
                                        {formatConversationTime(timestamp)}
                                      </span>
                                    </div>
                                    <span className="ai-assistant-history__item-preview">{truncate(preview, 80)}</span>
                                  </button>
                                  <button
                                    type="button"
                                    className="ai-assistant-history__item-delete"
                                    onClick={(event) => {
                                      event.preventDefault();
                                      event.stopPropagation();
                                      handleDeleteConversation(conversation.id);
                                    }}
                                    title="Delete conversation"
                                    aria-label={`Delete conversation ${conversation.title}`}
                                  >
                                    <FaTrash aria-hidden="true" />
                                  </button>
                                </div>
                              </li>
                            );
                          })}
                        </ul>
                      </div>
                    ))
                  ) : (
                    <p className="ai-assistant-sidebar__empty">
                      {historySearch.trim()
                        ? 'No conversations match your search.'
                        : 'No previous conversations yet.'}
                    </p>
                  )}
                </div>

                <div
                  className="ai-assistant-sidebar__content"
                  role="tabpanel"
                  id="assistant-history-panel-files"
                  aria-labelledby="assistant-history-tab-files"
                  hidden={historyTab !== 'files'}
                >
                  <div className="ai-assistant-files">
                    <section className="ai-assistant-files__section">
                      <h5 className="ai-assistant-files__title">Uploaded files</h5>
                      {fileHistory.uploads.length ? (
                        <ul className="ai-assistant-history__list">
                          {fileHistory.uploads.map((file) => {
                            const metaParts = [];
                            if (Number.isFinite(file.size)) {
                              metaParts.push(formatBytes(file.size));
                            }
                            metaParts.push(
                              `${formatConversationDay(file.timestamp)} · ${formatConversationTime(file.timestamp)}`,
                            );

                            return (
                              <li key={file.id} className="ai-assistant-history__item">
                                <div className="ai-assistant-history__item-row">
                                  <button
                                    type="button"
                                    className="ai-assistant-history__item-trigger ai-assistant-files__item-trigger"
                                    onClick={() => {
                                      handleSelectConversation(file.conversationId);
                                      setIsHistoryOpen(false);
                                    }}
                                  >
                                    <div className="ai-assistant-history__item-title-row">
                                      <span className="ai-assistant-history__item-title">{file.name}</span>
                                      <span className="ai-assistant-history__item-meta">{metaParts.join(' · ')}</span>
                                    </div>
                                    <span className="ai-assistant-history__item-preview">{file.conversationTitle}</span>
                                  </button>
                                </div>
                              </li>
                            );
                          })}
                        </ul>
                      ) : (
                        <p className="ai-assistant-sidebar__empty">No uploaded files yet.</p>
                      )}
                    </section>

                    <section className="ai-assistant-files__section">
                      <h5 className="ai-assistant-files__title">Assistant files</h5>
                      {fileHistory.downloads.length ? (
                        <ul className="ai-assistant-history__list">
                          {fileHistory.downloads.map((file) => {
                            const metaParts = [];
                            if (Number.isFinite(file.size)) {
                              metaParts.push(formatBytes(file.size));
                            }
                            metaParts.push(
                              `${formatConversationDay(file.timestamp)} · ${formatConversationTime(file.timestamp)}`,
                            );

                            return (
                              <li key={file.id} className="ai-assistant-history__item">
                                <div className="ai-assistant-history__item-row">
                                  <button
                                    type="button"
                                    className="ai-assistant-history__item-trigger ai-assistant-files__item-trigger"
                                    onClick={() => {
                                      handleSelectConversation(file.conversationId);
                                      setIsHistoryOpen(false);
                                    }}
                                  >
                                    <div className="ai-assistant-history__item-title-row">
                                      <span className="ai-assistant-history__item-title">{file.name}</span>
                                      <span className="ai-assistant-history__item-meta">{metaParts.join(' · ')}</span>
                                    </div>
                                    <span className="ai-assistant-history__item-preview">{file.conversationTitle}</span>
                                  </button>
                                  {file.url ? (
                                    <a
                                      className="ai-assistant-files__item-download"
                                      href={file.url}
                                      target="_blank"
                                      rel="noopener noreferrer"
                                    >
                                      <FaDownload aria-hidden="true" />
                                      <span className="visually-hidden">Download {file.name}</span>
                                    </a>
                                  ) : null}
                                </div>
                              </li>
                            );
                          })}
                        </ul>
                      ) : (
                        <p className="ai-assistant-sidebar__empty ai-assistant-sidebar__empty--muted">
                          No assistant files yet.
                        </p>
                      )}
                    </section>
                  </div>
                </div>
              </div>
            </aside>
          </div>
        )}

        <div className="ai-assistant-body">
          <div className="ai-assistant-main">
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

            <form ref={formRef} className="ai-assistant-form" onSubmit={handleSubmit}>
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
                  ref={textareaRef}
                  value={inputValue}
                  onChange={(event) =>
                    activeConversation && setDraftForConversation(activeConversation.id, event.target.value)
                  }
                  placeholder="Ask anything"
                  rows={1}
                  disabled={!activeConversation}
                  onKeyDown={handleTextareaKeyDown}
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
