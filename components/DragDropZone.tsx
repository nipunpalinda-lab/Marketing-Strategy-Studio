
import React, { useState, useRef } from 'react';

interface DragDropZoneProps {
  onFileSelect: (file: File) => void;
  imagePreview?: string | null;
  label?: string;
  subLabel?: string;
  heightClass?: string;
}

const DragDropZone: React.FC<DragDropZoneProps> = ({ 
  onFileSelect, 
  imagePreview, 
  label = "Upload Image", 
  subLabel = "Drag & Drop or Paste",
  heightClass = "h-40"
}) => {
  const [isDragOver, setIsDragOver] = useState(false);
  const inputRef = useRef<HTMLInputElement>(null);

  const handleDragOver = (e: React.DragEvent) => {
    e.preventDefault();
    setIsDragOver(true);
  };

  const handleDragLeave = (e: React.DragEvent) => {
    e.preventDefault();
    setIsDragOver(false);
  };

  const handleDrop = (e: React.DragEvent) => {
    e.preventDefault();
    setIsDragOver(false);
    if (e.dataTransfer.files && e.dataTransfer.files[0]) {
      onFileSelect(e.dataTransfer.files[0]);
    }
  };

  const handlePaste = (e: React.ClipboardEvent) => {
    if (e.clipboardData.files && e.clipboardData.files.length > 0) {
      const file = e.clipboardData.files[0];
      if (file.type.startsWith('image/')) {
        e.preventDefault();
        onFileSelect(file);
      }
    }
  };

  const handleChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.files && e.target.files[0]) {
      onFileSelect(e.target.files[0]);
    }
  };

  return (
    <div 
        className={`relative w-full ${heightClass} rounded-2xl border-2 border-dashed transition-all duration-300 cursor-pointer overflow-hidden group outline-none
            ${isDragOver 
                ? 'border-sky-400 bg-sky-900/20 scale-[1.02] shadow-lg shadow-sky-500/10' 
                : 'border-gray-700 bg-gray-950/50 hover:border-gray-500 hover:bg-gray-900 focus:border-sky-500 focus:ring-1 focus:ring-sky-500/50'
            }
        `}
        onDragOver={handleDragOver}
        onDragLeave={handleDragLeave}
        onDrop={handleDrop}
        onClick={() => inputRef.current?.click()}
        onPaste={handlePaste}
        tabIndex={0} // Make focusable to catch paste events
        title="Click to focus and Paste (Ctrl+V) an image"
    >
        <input 
            type="file" 
            ref={inputRef} 
            className="hidden" 
            accept="image/*" 
            onChange={handleChange} 
        />

        {imagePreview ? (
            <div className="w-full h-full relative">
                <img src={imagePreview} alt="Preview" className="w-full h-full object-contain p-2" />
                <div className="absolute inset-0 bg-black/50 opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center">
                    <p className="text-white font-bold text-sm">Change Image</p>
                </div>
            </div>
        ) : (
            <div className="w-full h-full flex flex-col items-center justify-center text-center p-2 pointer-events-none">
                 <div className={`w-10 h-10 mb-2 rounded-full flex items-center justify-center transition-colors
                    ${isDragOver ? 'bg-sky-500 text-white' : 'bg-gray-800 text-gray-400 group-hover:bg-gray-700'}
                `}>
                    <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M7 16a4 4 0 01-.88-7.903A5 5 0 1115.9 6L16 6a5 5 0 011 9.9M15 13l-3-3m0 0l-3 3m3-3v12" /></svg>
                </div>
                <p className="text-xs font-bold text-gray-300">{label}</p>
                {subLabel && <p className="text-[10px] text-gray-500">{subLabel}</p>}
            </div>
        )}
    </div>
  );
};

export default DragDropZone;
