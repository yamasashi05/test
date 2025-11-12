const STORAGE_KEY = 'app.signature.data.v1';

const emitUpdate = (value) => {
  if (typeof window !== 'undefined' && typeof window.dispatchEvent === 'function') {
    window.dispatchEvent(new CustomEvent('signature-updated', { detail: value || '' }));
  }
};

export const getStoredSignature = () => {
  if (typeof window === 'undefined' || !window.localStorage) return '';
  try {
    return window.localStorage.getItem(STORAGE_KEY) || '';
  } catch {
    return '';
  }
};

export const saveSignatureToStorage = (dataUrl) => {
  if (typeof window === 'undefined' || !window.localStorage) return;
  try {
    if (dataUrl) {
      window.localStorage.setItem(STORAGE_KEY, dataUrl);
    } else {
      window.localStorage.removeItem(STORAGE_KEY);
    }
  } catch {
    // ignore quota errors
  }
  emitUpdate(dataUrl);
};

export const clearSignatureStorage = () => {
  if (typeof window === 'undefined' || !window.localStorage) return;
  try {
    window.localStorage.removeItem(STORAGE_KEY);
  } catch {
    // ignore
  }
  emitUpdate('');
};

export const SIGNATURE_STORAGE_KEY = STORAGE_KEY;
