'use client';

import React, { useState } from 'react';
import { Camera, Loader2 } from 'lucide-react';
import { adminFetch } from '@/lib/admin-api';
import type { MediaAssetDto } from '@/lib/types';

export function MediaUploader({
  onUploaded,
  label = 'Add Photos (Phone Camera / Library)',
}: {
  onUploaded: (asset: MediaAssetDto) => void;
  label?: string;
}) {
  const [uploading, setUploading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleFiles = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = e.target.files;
    if (!files || files.length === 0) return;
    setUploading(true);
    setError(null);
    try {
      for (const file of Array.from(files)) {
        const form = new FormData();
        form.append('file', file);
        form.append('altText', file.name.replace(/\.[^.]+$/, ''));
        const res = await adminFetch<{ media: MediaAssetDto }>('/admin/media/upload', {
          method: 'POST',
          body: form,
        });
        onUploaded(res.media);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Upload failed');
    } finally {
      setUploading(false);
      e.target.value = '';
    }
  };

  return (
    <div className="space-y-2">
      <label className="inline-flex min-h-[48px] cursor-pointer items-center gap-2 rounded-full bg-[var(--surface-inverse)] px-5 py-3 text-xs font-semibold text-[var(--surface-canvas)] transition hover:opacity-90">
        {uploading ? <Loader2 className="h-4 w-4 animate-spin" /> : <Camera className="h-4 w-4" />}
        <span>{uploading ? 'Optimizing WebP...' : label}</span>
        <input
          type="file"
          accept="image/*"
          multiple
          disabled={uploading}
          onChange={handleFiles}
          className="hidden"
        />
      </label>
      {error && <p className="text-xs text-[var(--status-unavailable)]">{error}</p>}
    </div>
  );
}
