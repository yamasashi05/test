import { useEffect, useState } from 'react';
import { SIGNATURE_STORAGE_KEY, getStoredSignature } from '../Components/signatureStorage';

export default function useSignatureImage() {
  const [signature, setSignature] = useState(() => {
    try {
      return getStoredSignature();
    } catch {
      return '';
    }
  });

  useEffect(() => {
    const handleStorage = (event) => {
      if (event?.key === SIGNATURE_STORAGE_KEY) {
        setSignature(event.newValue || '');
      }
    };

    const handleCustom = (event) => {
      if (typeof event?.detail === 'string' || !event?.detail) {
        setSignature(event.detail || '');
      }
    };

    if (typeof window !== 'undefined') {
      window.addEventListener('storage', handleStorage);
      window.addEventListener('signature-updated', handleCustom);
    }

    return () => {
      if (typeof window !== 'undefined') {
        window.removeEventListener('storage', handleStorage);
        window.removeEventListener('signature-updated', handleCustom);
      }
    };
  }, []);

  return signature;
}
