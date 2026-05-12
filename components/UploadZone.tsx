'use client';

import { useRef, useState, DragEvent, ChangeEvent } from 'react';

interface Props {
  onFile: (file: File) => void;
  file: File | null;
}

export default function UploadZone({ onFile, file }: Props) {
  const inputRef = useRef<HTMLInputElement>(null);
  const [dragging, setDragging] = useState(false);

  function handleDrop(e: DragEvent<HTMLDivElement>) {
    e.preventDefault();
    setDragging(false);
    const dropped = e.dataTransfer.files[0];
    if (dropped && dropped.name.endsWith('.csv')) onFile(dropped);
  }

  function handleChange(e: ChangeEvent<HTMLInputElement>) {
    const picked = e.target.files?.[0];
    if (picked) onFile(picked);
  }

  return (
    <div
      role="button"
      tabIndex={0}
      onDragOver={e => { e.preventDefault(); setDragging(true); }}
      onDragLeave={() => setDragging(false)}
      onDrop={handleDrop}
      onClick={() => inputRef.current?.click()}
      onKeyDown={e => e.key === 'Enter' && inputRef.current?.click()}
      className={`
        relative border border-dashed rounded-xl p-8 text-center cursor-pointer
        transition-all duration-150 select-none
        ${dragging
          ? 'border-blue-500 bg-blue-500/5'
          : file
          ? 'border-green-500/40 bg-[#0f0f0f]'
          : 'border-[#2a2a2a] bg-[#0f0f0f] hover:border-[#3a3a3a]'
        }
      `}
    >
      <input
        ref={inputRef}
        type="file"
        accept=".csv"
        className="sr-only"
        onChange={handleChange}
      />

      <div className="flex flex-col items-center gap-3 pointer-events-none">
        {file ? (
          <>
            <span className="w-2 h-2 rounded-full bg-green-500" />
            <p className="text-white font-medium text-sm">{file.name}</p>
            <p className="text-zinc-600 text-xs">{(file.size / 1024).toFixed(1)} KB — click to replace</p>
          </>
        ) : (
          <>
            <div className="w-10 h-10 rounded-lg bg-[#1a1a1a] border border-[#2a2a2a] flex items-center justify-center">
              <svg className="w-5 h-5 text-zinc-500" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5}
                  d="M7 16a4 4 0 01-.88-7.903A5 5 0 1115.9 6L16 6a5 5 0 011 9.9M15 13l-3-3m0 0l-3 3m3-3v12" />
              </svg>
            </div>
            <div>
              <p className="text-zinc-300 font-medium text-sm">Drop your LinkedIn CSV here</p>
              <p className="text-zinc-600 text-xs mt-1">or click to browse</p>
            </div>
            <p className="text-zinc-700 text-xs max-w-xs">
              LinkedIn → Settings → Data Privacy → Get a copy of your data → Connections
            </p>
          </>
        )}
      </div>
    </div>
  );
}
