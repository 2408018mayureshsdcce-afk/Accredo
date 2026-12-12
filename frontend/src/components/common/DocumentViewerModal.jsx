import React, { useEffect, useState } from 'react';
import { Download, FileText, Loader2, AlertCircle } from 'lucide-react';
import Modal from './Modal';
import api from '../../services/api';

/**
 * Opens a real stored file. Files sit behind the JWT, so they are fetched through the API as a
 * blob (an <img>/<iframe> pointed at the URL directly would be sent without the token).
 *
 * `document` = { name, type (mime), size?, downloadUrl }   — downloadUrl is relative to /api.
 */
const DocumentViewerModal = ({ isOpen, onClose, document: doc }) => {
  const [blobUrl, setBlobUrl] = useState(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    if (!isOpen || !doc?.downloadUrl) return undefined;
    let revoked = false;
    let url = null;
    setLoading(true);
    setError('');
    setBlobUrl(null);
    api
      .get(doc.downloadUrl, { responseType: 'blob' })
      .then((res) => {
        if (revoked) return;
        url = URL.createObjectURL(new Blob([res.data], { type: doc.type || res.data.type }));
        setBlobUrl(url);
      })
      .catch(() => !revoked && setError('This file could not be loaded. It may have been removed, or you may not have access.'))
      .finally(() => !revoked && setLoading(false));
    return () => {
      revoked = true;
      if (url) URL.revokeObjectURL(url);
    };
  }, [isOpen, doc?.downloadUrl, doc?.type]);

  if (!doc) return null;
  const isImage = doc.type?.startsWith('image/');
  const isPdf = doc.type === 'application/pdf';

  return (
    <Modal isOpen={isOpen} onClose={onClose} title={doc.name} subtitle={doc.size ? `${doc.type || 'File'} · ${doc.size}` : doc.type} maxWidth="max-w-4xl">
      <div className="space-y-4">
        <div className="min-h-[320px] max-h-[70vh] bg-slate-50 border border-brand-border rounded-xl overflow-auto flex items-center justify-center">
          {loading && (
            <div className="flex items-center space-x-2 text-sm text-brand-muted">
              <Loader2 className="w-4 h-4 animate-spin" />
              <span>Loading file…</span>
            </div>
          )}
          {error && (
            <div className="flex items-center space-x-2 text-sm text-rose-600 px-6 text-center">
              <AlertCircle className="w-4 h-4 flex-shrink-0" />
              <span>{error}</span>
            </div>
          )}
          {blobUrl && isImage && <img src={blobUrl} alt={doc.name} className="max-w-full max-h-[68vh] object-contain" />}
          {blobUrl && isPdf && <iframe title={doc.name} src={blobUrl} className="w-full h-[68vh] border-0" />}
          {blobUrl && !isImage && !isPdf && (
            <div className="text-center space-y-2 p-8">
              <FileText className="w-10 h-10 text-slate-400 mx-auto" />
              <p className="text-sm text-slate-600">This file type can’t be previewed in the browser.</p>
              <p className="text-xs text-brand-muted">Download it to open it.</p>
            </div>
          )}
        </div>
        <div className="flex justify-end">
          {blobUrl ? (
            <a
              href={blobUrl}
              download={doc.name}
              className="inline-flex items-center space-x-2 px-4 py-2 bg-brand-cyan text-white text-sm font-medium rounded-lg hover:bg-brand-cyanHover transition-colors"
            >
              <Download className="w-4 h-4" />
              <span>Download</span>
            </a>
          ) : (
            <button type="button" disabled className="inline-flex items-center space-x-2 px-4 py-2 bg-slate-200 text-slate-400 text-sm font-medium rounded-lg cursor-not-allowed">
              <Download className="w-4 h-4" />
              <span>Download</span>
            </button>
          )}
        </div>
      </div>
    </Modal>
  );
};

export default DocumentViewerModal;
