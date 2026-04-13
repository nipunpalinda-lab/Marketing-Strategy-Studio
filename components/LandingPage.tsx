
import React from 'react';
import { DashboardTab } from '../types';

interface LandingPageProps {
  onNavigate: (tab: DashboardTab) => void;
}

const LandingPage: React.FC<LandingPageProps> = ({ onNavigate }) => {
  return (
    <div className="w-full max-w-7xl mx-auto space-y-10 animate-fade-in-up pb-12">
      
      {/* Hero Section */}
      <div className="text-center space-y-4 py-10">
        <h1 className="text-5xl md:text-6xl font-extrabold text-transparent bg-clip-text bg-gradient-to-r from-sky-400 via-purple-400 to-emerald-400 tracking-tight">
          Lumina AI Studio
        </h1>
        <p className="text-gray-400 text-lg md:text-xl max-w-2xl mx-auto font-light">
          Your centralized command center for strategic sales intelligence, creative visualization, and market forecasting.
        </p>
      </div>

      {/* Bento Grid */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
        
        {/* Card: Discovery */}
        <div 
          onClick={() => onNavigate('discovery')}
          className="group relative h-64 bg-gray-900/40 backdrop-blur-xl border border-gray-800 rounded-3xl p-8 cursor-pointer hover:border-sky-500/50 hover:bg-gray-900/60 transition-all duration-300 overflow-hidden"
        >
          <div className="absolute top-0 right-0 p-32 bg-sky-600/10 rounded-full blur-3xl -mr-16 -mt-16 group-hover:bg-sky-600/20 transition-all"></div>
          <div className="relative z-10 flex flex-col h-full justify-between">
            <div className="p-3 bg-sky-900/30 w-fit rounded-xl border border-sky-500/30 text-sky-400 group-hover:scale-110 transition-transform">
              <svg className="w-8 h-8" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z" /></svg>
            </div>
            <div>
              <h3 className="text-2xl font-bold text-white mb-2 group-hover:text-sky-300 transition-colors">Discovery & Deep Dive</h3>
              <p className="text-gray-400 text-sm">Automated web crawling and strategic client profiling.</p>
            </div>
          </div>
        </div>

        {/* Card: Predictor */}
        <div 
          onClick={() => onNavigate('predictor')}
          className="group relative h-64 bg-gray-900/40 backdrop-blur-xl border border-gray-800 rounded-3xl p-8 cursor-pointer hover:border-emerald-500/50 hover:bg-gray-900/60 transition-all duration-300 overflow-hidden"
        >
          <div className="absolute top-0 right-0 p-32 bg-emerald-600/10 rounded-full blur-3xl -mr-16 -mt-16 group-hover:bg-emerald-600/20 transition-all"></div>
          <div className="relative z-10 flex flex-col h-full justify-between">
            <div className="p-3 bg-emerald-900/30 w-fit rounded-xl border border-emerald-500/30 text-emerald-400 group-hover:scale-110 transition-transform">
              <svg className="w-8 h-8" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 19v-6a2 2 0 00-2-2H5a2 2 0 00-2 2v6a2 2 0 002 2h2a2 2 0 002-2zm0 0V9a2 2 0 012-2h2a2 2 0 012 2v10m-6 0a2 2 0 002 2h2a2 2 0 002-2m0 0V5a2 2 0 012-2h2a2 2 0 012 2v14a2 2 0 01-2 2h-2a2 2 0 01-2-2z" /></svg>
            </div>
            <div>
              <h3 className="text-2xl font-bold text-white mb-2 group-hover:text-emerald-300 transition-colors">Market Predictor</h3>
              <p className="text-gray-400 text-sm">Pre-suasion forecasts and industry trend analysis.</p>
            </div>
          </div>
        </div>

        {/* Card: Strategy */}
        <div 
          onClick={() => onNavigate('strategy')}
          className="group relative h-64 bg-gray-900/40 backdrop-blur-xl border border-gray-800 rounded-3xl p-8 cursor-pointer hover:border-green-500/50 hover:bg-gray-900/60 transition-all duration-300 overflow-hidden"
        >
          <div className="absolute top-0 right-0 p-32 bg-green-600/10 rounded-full blur-3xl -mr-16 -mt-16 group-hover:bg-green-600/20 transition-all"></div>
          <div className="relative z-10 flex flex-col h-full justify-between">
            <div className="p-3 bg-green-900/30 w-fit rounded-xl border border-green-500/30 text-green-400 group-hover:scale-110 transition-transform">
              <svg className="w-8 h-8" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 20l-5.447-2.724A1 1 0 013 16.382V5.618a1 1 0 011.447-.894L9 7m0 13l6-3m-6 3V7m6 10l4.553 2.276A1 1 0 0021 18.382V7.618a1 1 0 00-.553-.894L15 4m0 13V4m0 0L9 7" /></svg>
            </div>
            <div>
              <h3 className="text-2xl font-bold text-white mb-2 group-hover:text-green-300 transition-colors">Strategy Advisor</h3>
              <p className="text-gray-400 text-sm">Detailed attack plans and roadmap generation.</p>
            </div>
          </div>
        </div>

        {/* Card: Quick Visuals */}
        <div 
          onClick={() => onNavigate('quick_visual')}
          className="group relative h-64 bg-gray-900/40 backdrop-blur-xl border border-gray-800 rounded-3xl p-8 cursor-pointer hover:border-pink-500/50 hover:bg-gray-900/60 transition-all duration-300 overflow-hidden"
        >
          <div className="absolute top-0 right-0 p-32 bg-pink-600/10 rounded-full blur-3xl -mr-16 -mt-16 group-hover:bg-pink-600/20 transition-all"></div>
          <div className="relative z-10 flex flex-col h-full justify-between">
            <div className="p-3 bg-pink-900/30 w-fit rounded-xl border border-pink-500/30 text-pink-400 group-hover:scale-110 transition-transform">
              <svg className="w-8 h-8" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 16l4.586-4.586a2 2 0 012.828 0L16 16m-2-2l1.586-1.586a2 2 0 012.828 0L20 14m-6-6h.01M6 20h12a2 2 0 002-2V6a2 2 0 00-2-2H6a2 2 0 00-2 2v12a2 2 0 002 2z" /></svg>
            </div>
            <div>
              <h3 className="text-2xl font-bold text-white mb-2 group-hover:text-pink-300 transition-colors">Quick Visuals</h3>
              <p className="text-gray-400 text-sm">Generate high-velocity branded mockups and sales hooks.</p>
            </div>
          </div>
        </div>

        {/* Card: Visual Studio */}
        <div 
          onClick={() => onNavigate('visuals')}
          className="group relative h-64 bg-gray-900/40 backdrop-blur-xl border border-gray-800 rounded-3xl p-8 cursor-pointer hover:border-sky-500/50 hover:bg-gray-900/60 transition-all duration-300 overflow-hidden"
        >
          <div className="absolute top-0 right-0 p-32 bg-sky-600/10 rounded-full blur-3xl -mr-16 -mt-16 group-hover:bg-sky-600/20 transition-all"></div>
          <div className="relative z-10 flex flex-col h-full justify-between">
            <div className="p-3 bg-sky-900/30 w-fit rounded-xl border border-sky-500/30 text-sky-400 group-hover:scale-110 transition-transform">
              <svg className="w-8 h-8" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 6a2 2 0 012-2h2a2 2 0 012 2v2a2 2 0 01-2 2H6a2 2 0 01-2-2V6zM14 6a2 2 0 012-2h2a2 2 0 012 2v2a2 2 0 01-2 2h-2a2 2 0 01-2-2V6zM4 16a2 2 0 012-2h2a2 2 0 01-2 2H6a2 2 0 01-2-2v-2zM14 16a2 2 0 012-2h2a2 2 0 01-2 2h-2a2 2 0 01-2-2v-2z" /></svg>
            </div>
            <div>
              <h3 className="text-2xl font-bold text-white mb-2 group-hover:text-sky-300 transition-colors">Visual Studio</h3>
              <p className="text-gray-400 text-sm">Professional AI product photography and studio lighting.</p>
            </div>
          </div>
        </div>

        {/* Card: Video Production */}
        <div 
          onClick={() => onNavigate('video_studio')}
          className="group relative h-64 bg-gray-900/40 backdrop-blur-xl border border-gray-800 rounded-3xl p-8 cursor-pointer hover:border-sky-400/50 hover:bg-gray-900/60 transition-all duration-300 overflow-hidden"
        >
          <div className="absolute top-0 right-0 p-32 bg-sky-500/10 rounded-full blur-3xl -mr-16 -mt-16 group-hover:bg-sky-500/20 transition-all"></div>
          <div className="relative z-10 flex flex-col h-full justify-between">
            <div className="p-3 bg-sky-900/30 w-fit rounded-xl border border-sky-500/30 text-sky-400 group-hover:scale-110 transition-transform">
              <svg className="w-8 h-8" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 10l4.553-2.276A1 1 0 0121 8.618v6.764a1 1 0 01-1.447.894L15 14M5 18h8a2 2 0 002-2V8a2 2 0 00-2-2H5a2 2 0 00-2 2v8a2 2 0 002 2z" /></svg>
            </div>
            <div>
              <h3 className="text-2xl font-bold text-white mb-2 group-hover:text-sky-400 transition-colors">Video Production</h3>
              <p className="text-gray-400 text-sm">Cinematic high-end product commercials via Veo.</p>
            </div>
          </div>
        </div>

        {/* Card: Presentation */}
        <div 
          onClick={() => onNavigate('presentation')}
          className="group relative h-64 bg-gray-900/40 backdrop-blur-xl border border-gray-800 rounded-3xl p-8 cursor-pointer hover:border-indigo-500/50 hover:bg-gray-900/60 transition-all duration-300 overflow-hidden"
        >
          <div className="absolute top-0 right-0 p-32 bg-indigo-600/10 rounded-full blur-3xl -mr-16 -mt-16 group-hover:bg-indigo-600/20 transition-all"></div>
          <div className="relative z-10 flex flex-col h-full justify-between">
            <div className="p-3 bg-indigo-900/30 w-fit rounded-xl border border-indigo-500/30 text-indigo-400 group-hover:scale-110 transition-transform">
              <svg className="w-8 h-8" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 20H5a2 2 0 01-2-2V6a2 2 0 012-2h10a2 2 0 012 2v1m2 13a2 2 0 01-2-2V7m2 13a2 2 0 002-2V9a2 2 0 00-2-2h-2m-4-3H9M7 16h6M7 8h6v4H7V8z" /></svg>
            </div>
            <div>
              <h3 className="text-2xl font-bold text-white mb-2 group-hover:text-indigo-300 transition-colors">Presentation Architect</h3>
              <p className="text-gray-400 text-sm">Structure compelling slide decks and narratives.</p>
            </div>
          </div>
        </div>

        {/* Card: Email Generator */}
        <div 
          onClick={() => onNavigate('communication')}
          className="group relative h-64 bg-gray-900/40 backdrop-blur-xl border border-gray-800 rounded-3xl p-8 cursor-pointer hover:border-blue-500/50 hover:bg-gray-900/60 transition-all duration-300 overflow-hidden"
        >
          <div className="absolute top-0 right-0 p-32 bg-blue-600/10 rounded-full blur-3xl -mr-16 -mt-16 group-hover:bg-blue-600/20 transition-all"></div>
          <div className="relative z-10 flex flex-col h-full justify-between">
            <div className="p-3 bg-blue-900/30 w-fit rounded-xl border border-blue-500/30 text-blue-400 group-hover:scale-110 transition-transform">
              <svg className="w-8 h-8" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M3 8l7.89 5.26a2 2 0 002.22 0L21 8M5 19h14a2 2 0 002-2V7a2 2 0 00-2-2H5a2 2 0 00-2 2v10a2 2 0 002 2z" /></svg>
            </div>
            <div>
              <h3 className="text-2xl font-bold text-white mb-2 group-hover:text-blue-300 transition-colors">Email Generator</h3>
              <p className="text-gray-400 text-sm">Draft hyper-personalized, tone-adjusted outreach emails.</p>
            </div>
          </div>
        </div>

        {/* Card: Urgency Calculator */}
        <div 
          onClick={() => onNavigate('calculator')}
          className="group relative h-64 bg-gray-900/40 backdrop-blur-xl border border-gray-800 rounded-3xl p-8 cursor-pointer hover:border-orange-500/50 hover:bg-gray-900/60 transition-all duration-300 overflow-hidden"
        >
          <div className="absolute top-0 right-0 p-32 bg-orange-600/10 rounded-full blur-3xl -mr-16 -mt-16 group-hover:bg-orange-600/20 transition-all"></div>
          <div className="relative z-10 flex flex-col h-full justify-between">
            <div className="p-3 bg-orange-900/30 w-fit rounded-xl border border-orange-500/30 text-orange-400 group-hover:scale-110 transition-transform">
              <svg className="w-8 h-8" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 8v4l3 3m6-3a9 9 0 11-18 0 9 9 0 0118 0z" /></svg>
            </div>
            <div>
              <h3 className="text-2xl font-bold text-white mb-2 group-hover:text-orange-300 transition-colors">Urgency Calculator</h3>
              <p className="text-gray-400 text-sm">Calculate production timelines and create urgency.</p>
            </div>
          </div>
        </div>

      </div>
    </div>
  );
};

export default LandingPage;
