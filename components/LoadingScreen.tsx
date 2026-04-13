import React, { useState, useEffect } from 'react';

const MESSAGES = [
    "Analyzing light and composition...",
    "Setting up the virtual studio...",
    "Adjusting the aperture...",
    "Applying cinematic grading...",
    "Rendering final touches..."
];

const LoadingScreen: React.FC = () => {
  const [msgIndex, setMsgIndex] = useState(0);

  useEffect(() => {
    const interval = setInterval(() => {
        setMsgIndex(prev => (prev + 1) % MESSAGES.length);
    }, 2500);
    return () => clearInterval(interval);
  }, []);

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-gray-950/90 backdrop-blur-sm">
      <div className="text-center max-w-md px-4">
        <div className="relative w-24 h-24 mx-auto mb-8">
            <div className="absolute inset-0 border-4 border-sky-900 rounded-full"></div>
            <div className="absolute inset-0 border-t-4 border-sky-500 rounded-full animate-spin"></div>
            <div className="absolute inset-4 border-4 border-purple-900 rounded-full"></div>
            <div className="absolute inset-4 border-b-4 border-purple-500 rounded-full animate-spin-slow"></div>
        </div>
        
        <h2 className="text-3xl font-bold text-white mb-2">Creating Magic</h2>
        <div className="h-8 overflow-hidden relative">
            <p className="text-gray-400 text-lg animate-pulse transition-all duration-500 absolute w-full">
                {MESSAGES[msgIndex]}
            </p>
        </div>
      </div>
    </div>
  );
};

export default LoadingScreen;
