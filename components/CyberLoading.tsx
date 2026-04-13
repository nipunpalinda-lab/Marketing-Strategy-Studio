
import React, { useState, useEffect } from 'react';

const SYSTEM_TASKS = [
    "Initializing Neural Handshake...",
    "Scraping Competitor Signals...",
    "Simulating Consumer Psychology...",
    "Calibrating Market Sensors...",
    "Optimizing Strategy Vectors...",
    "Synthesizing Creative Matrices...",
    "Predicting Future Outcomes...",
    "Decoding Buying Patterns...",
    "Generating Persuasion Hooks...",
    "Finalizing Tactical Roadmap..."
];

const FUN_FACTS = [
    "DID YOU KNOW? The 'Endowment Effect' suggests people value items more simply because they own them.",
    "PSYCHOLOGY TIP: 'Loss Aversion' is twice as powerful as the pleasure of gaining.",
    "STRATEGY BIT: The best time to send an email is usually Tuesday at 10 AM.",
    "AI THOUGHT: I'm currently reading the entire internet. It's... noisy.",
    "SALES FACT: 80% of sales require 5 follow-up calls after the meeting.",
    "BRAIN HACK: Using a person's name activates a specific region in their brain.",
    "Did you know? Promotional products have a higher recall rate than TV ads.",
    "Processing millions of data points (and drinking virtual coffee)..."
];

const CyberLoading: React.FC = () => {
  const [taskIndex, setTaskIndex] = useState(0);
  const [factIndex, setFactIndex] = useState(Math.floor(Math.random() * FUN_FACTS.length));

  useEffect(() => {
    const taskInterval = setInterval(() => {
        setTaskIndex(prev => (prev + 1) % SYSTEM_TASKS.length);
    }, 1800);

    const factInterval = setInterval(() => {
        setFactIndex(prev => (prev + 1) % FUN_FACTS.length);
    }, 4000);

    return () => {
        clearInterval(taskInterval);
        clearInterval(factInterval);
    };
  }, []);

  return (
    <div className="fixed inset-0 z-[100] flex items-center justify-center bg-gray-950/95 backdrop-blur-md">
      <div className="w-full max-w-2xl px-6 relative">
        {/* Decorative Grid Lines */}
        <div className="absolute top-0 left-0 w-full h-1 bg-gradient-to-r from-transparent via-sky-500 to-transparent opacity-50"></div>
        <div className="absolute bottom-0 left-0 w-full h-1 bg-gradient-to-r from-transparent via-purple-500 to-transparent opacity-50"></div>
        
        <div className="text-center space-y-8">
            
            {/* Spinner */}
            <div className="relative w-32 h-32 mx-auto">
                <div className="absolute inset-0 border-t-4 border-sky-500 rounded-full animate-spin"></div>
                <div className="absolute inset-4 border-r-4 border-purple-500 rounded-full animate-spin-slow"></div>
                <div className="absolute inset-8 border-b-4 border-emerald-500 rounded-full animate-spin" style={{ animationDirection: 'reverse' }}></div>
                <div className="absolute inset-0 flex items-center justify-center">
                    <svg className="w-10 h-10 text-white animate-pulse" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M13 10V3L4 14h7v7l9-11h-7z" /></svg>
                </div>
            </div>

            {/* System Task Text */}
            <div className="space-y-2">
                <h2 className="text-2xl md:text-3xl font-bold text-white tracking-tight animate-pulse">
                    Lumina AI Processing
                </h2>
                <div className="h-8 overflow-hidden">
                    <p className="text-sky-400 font-mono text-lg font-medium transition-all duration-500 transform">
                        {`> ${SYSTEM_TASKS[taskIndex]}`}
                    </p>
                </div>
            </div>

            {/* Fun Fact Card */}
            <div className="mt-12 bg-gray-900/50 border border-gray-700 rounded-xl p-6 max-w-xl mx-auto backdrop-blur-sm">
                <p className="text-purple-300 text-xs font-bold uppercase tracking-widest mb-2">While you wait...</p>
                <p className="text-gray-300 text-sm md:text-base leading-relaxed italic">
                    "{FUN_FACTS[factIndex]}"
                </p>
            </div>

        </div>
      </div>
    </div>
  );
};

export default CyberLoading;
