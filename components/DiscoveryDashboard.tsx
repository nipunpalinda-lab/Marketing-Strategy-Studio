
import React, { useState, useEffect } from 'react';
import Markdown from 'react-markdown';
import Mermaid from './Mermaid';
import { ClientProfile, UpsellSuggestion, DeepDiveAnalysis, DiscoverySession } from '../types';
import { generateUpsellSuggestions, performDeepDive } from '../services/geminiService';
import { generateDiscoveryPDF } from '../services/pdfService';
import CyberLoading from './CyberLoading';

interface DiscoveryDashboardProps {
  clientProfile: ClientProfile;
  setClientProfile: (p: ClientProfile) => void;
  onProductSelect: (productName: string) => void;
}

const DiscoveryDashboard: React.FC<DiscoveryDashboardProps> = ({ clientProfile, setClientProfile, onProductSelect }) => {
  // Session State
  const [sessions, setSessions] = useState<DiscoverySession[]>(() => {
      const saved = localStorage.getItem('lumina_discovery_sessions');
      try {
          const parsed = saved ? JSON.parse(saved) : null;
          if (Array.isArray(parsed) && parsed.length > 0) return parsed;
      } catch (e) {}

      // Initialize with one default session
      return [{
          id: 'default',
          name: 'New Analysis',
          profile: { ...clientProfile },
          data: null,
          lastUpdated: Date.now()
      }];
  });

  const [activeSessionId, setActiveSessionId] = useState<string>(sessions?.[0]?.id || 'default');
  const [isGenerating, setIsGenerating] = useState(false);

  // Persistence
  useEffect(() => { localStorage.setItem('lumina_discovery_sessions', JSON.stringify(sessions)); }, [sessions]);

  // Sync active session with global App state when switching tabs
  const activeSession = sessions?.find(s => s.id === activeSessionId) || sessions?.[0];
  
  useEffect(() => {
      if (activeSession) {
          setClientProfile(activeSession.profile);
      }
  }, [activeSessionId]); 

  const updateActiveSessionProfile = (updates: Partial<ClientProfile>) => {
      setSessions(prev => prev.map(s => {
          if (s.id === activeSessionId) {
              return { ...s, profile: { ...s.profile, ...updates }, lastUpdated: Date.now() };
          }
          return s;
      }));
      setClientProfile({ ...activeSession.profile, ...updates });
  };

  const handleCreateSession = () => {
      const newId = `session_${Date.now()}`;
      const newSession: DiscoverySession = {
          id: newId,
          name: `Analysis ${sessions.length + 1}`,
          profile: {
              companyName: '',
              contactName: '',
              contactRole: '',
              industry: '',
              occasion: '',
              clientLocation: '',
              shortDescription: '',
              inquiredProducts: []
          },
          data: null,
          lastUpdated: Date.now()
      };
      setSessions(prev => [...prev, newSession]);
      setActiveSessionId(newId);
  };

  const handleDeleteSession = (id: string, e: React.MouseEvent) => {
      e.stopPropagation();
      if (sessions.length <= 1) {
          alert("Cannot delete the last session.");
          return;
      }
      if (confirm("Delete this analysis?")) {
          const newSessions = sessions.filter(s => s.id !== id);
          setSessions(newSessions);
          if (activeSessionId === id) {
              setActiveSessionId(newSessions[0].id);
          }
      }
  };

  const handleGenerate = async () => {
    if (!activeSession.profile.companyName || !activeSession.profile.clientLocation) {
        alert("Company Name and Location are required.");
        return;
    }
    
    setIsGenerating(true);
    
    try {
        /* Accessing pre-configured aistudio via window casting to avoid declaration conflicts */
        const aistudio = (window as any).aistudio;
        if (aistudio) {
            const hasKey = await aistudio.hasSelectedApiKey();
            if (!hasKey) {
                await aistudio.openSelectKey();
                // Proceed assuming key selection was triggered
            }
        }

        const deepDiveRes = await performDeepDive(activeSession.profile);
        
        setSessions(prev => prev.map(s => {
            if (s.id === activeSessionId) {
                return { 
                    ...s, 
                    data: deepDiveRes, 
                    name: s.profile.companyName || s.name, // Rename tab to company
                    lastUpdated: Date.now() 
                };
            }
            return s;
        }));

    } catch (e) {
        console.error(e);
        alert("Analysis failed. Please try again.");
    } finally {
        setIsGenerating(false);
    }
  };

  const handleDownloadPDF = () => {
      if (!activeSession.data) return;
      generateDiscoveryPDF(activeSession.data, activeSession.profile.companyName, activeSession.profile.clientLocation || "Unknown");
  };

  if (!activeSession) return null;

  const deepDiveData = activeSession.data;

  return (
    <div className="w-full max-w-[1400px] mx-auto space-y-6 animate-fade-in-up pb-12">
        {isGenerating && <CyberLoading />}
        
        {/* Session Tabs */}
        <div className="flex items-center space-x-2 overflow-x-auto pb-2 border-b border-gray-800 scrollbar-hide">
            {sessions.map(s => (
                <div 
                    key={s.id}
                    onClick={() => setActiveSessionId(s.id)}
                    className={`group relative flex items-center px-4 py-2 rounded-t-lg cursor-pointer transition-all min-w-[120px] justify-between
                        ${activeSessionId === s.id 
                            ? 'bg-gray-800 text-white border-b-2 border-sky-500' 
                            : 'bg-gray-900/50 text-gray-500 hover:text-gray-300 hover:bg-gray-800'
                        }
                    `}
                >
                    <span className="truncate text-sm font-medium pr-2 max-w-[100px]">{s.name}</span>
                    {sessions.length > 1 && (
                        <button 
                            onClick={(e) => handleDeleteSession(s.id, e)}
                            className="opacity-0 group-hover:opacity-100 text-gray-500 hover:text-red-400 p-1 rounded-full transition-opacity"
                        >
                            &times;
                        </button>
                    )}
                </div>
            ))}
            <button 
                onClick={handleCreateSession}
                className="px-3 py-2 text-gray-500 hover:text-sky-400 hover:bg-sky-900/20 rounded-lg transition-colors flex items-center"
            >
                <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 4v16m8-8H4" /></svg>
            </button>
        </div>

        {/* Top Banner: Inputs */}
        <div className="bg-gray-900/80 backdrop-blur-xl border border-gray-700 rounded-2xl p-6 shadow-xl">
            <div className="flex justify-between items-start mb-4">
                <h2 className="text-xl font-bold text-white flex items-center">
                    <span className="bg-sky-500/20 text-sky-400 p-1.5 rounded-lg mr-3">
                        <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z" /></svg>
                    </span>
                    Client Analysis Intelligence
                </h2>
                <div className="flex gap-3">
                    <button 
                        onClick={handleDownloadPDF}
                        disabled={!deepDiveData}
                        className="px-4 py-2 bg-gray-800 hover:bg-gray-700 text-white font-bold rounded-xl transition-all border border-gray-700 disabled:opacity-50 disabled:cursor-not-allowed flex items-center text-sm"
                    >
                         <svg className="w-4 h-4 mr-2" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 16v1a3 3 0 003 3h10a3 3 0 003-3v-1m-4-4l-4 4m0 0l-4-4m4 4V4" /></svg>
                         Export PDF
                    </button>
                    <button 
                        onClick={handleGenerate}
                        disabled={isGenerating || !activeSession.profile.companyName}
                        className="px-6 py-2 bg-gradient-to-r from-sky-600 to-blue-700 hover:from-sky-500 hover:to-blue-600 text-white font-bold rounded-xl transition-all shadow-lg flex items-center disabled:opacity-50 disabled:cursor-not-allowed text-sm"
                    >
                        Run Analysis
                    </button>
                </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
                <div>
                    <label className="text-[10px] font-bold text-sky-200 uppercase block mb-1">Company</label>
                    <input 
                        type="text" 
                        className="w-full bg-gray-950 border border-gray-600 rounded-lg px-3 py-2 text-white focus:border-sky-500 outline-none text-sm"
                        value={activeSession.profile.companyName}
                        onChange={e => updateActiveSessionProfile({ companyName: e.target.value })}
                        placeholder="e.g. Acme Corp"
                    />
                </div>
                 <div>
                    <label className="text-[10px] font-bold text-sky-200 uppercase block mb-1 flex items-center gap-1">Company LinkedIn <span className="text-sky-500 text-[8px] bg-sky-900/20 px-1 rounded">CRAWL</span></label>
                    <input 
                        type="text" 
                        className="w-full bg-gray-950 border border-gray-600 rounded-lg px-3 py-2 text-white focus:border-sky-500 outline-none text-sm"
                        value={activeSession.profile.companyLinkedIn || ''}
                        onChange={e => updateActiveSessionProfile({ companyLinkedIn: e.target.value })}
                        placeholder="LinkedIn URL"
                    />
                </div>
                <div>
                    <label className="text-[10px] font-bold text-sky-200 uppercase block mb-1">Location</label>
                    <input 
                        type="text" 
                        className="w-full bg-gray-950 border border-gray-600 rounded-lg px-3 py-2 text-white focus:border-sky-500 outline-none text-sm"
                        value={activeSession.profile.clientLocation || ''}
                        onChange={e => updateActiveSessionProfile({ clientLocation: e.target.value })}
                        placeholder="e.g. Brisbane, QLD"
                    />
                </div>
                <div>
                    <label className="text-[10px] font-bold text-sky-200 uppercase block mb-1">Industry</label>
                    <input 
                        type="text" 
                        className="w-full bg-gray-950 border border-gray-600 rounded-lg px-3 py-2 text-white focus:border-sky-500 outline-none text-sm"
                        value={activeSession.profile.industry}
                        onChange={e => updateActiveSessionProfile({ industry: e.target.value })}
                        placeholder="e.g. Mining"
                    />
                </div>
            </div>
            
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4 mt-4">
                <div>
                    <label className="text-[10px] font-bold text-sky-200 uppercase block mb-1">Contact Name</label>
                    <input 
                        type="text" 
                        className="w-full bg-gray-950 border border-gray-600 rounded-lg px-3 py-2 text-white focus:border-sky-500 outline-none text-sm"
                        value={activeSession.profile.contactName}
                        onChange={e => updateActiveSessionProfile({ contactName: e.target.value })}
                        placeholder="Name"
                    />
                </div>
                <div>
                    <label className="text-[10px] font-bold text-sky-200 uppercase block mb-1">Contact Role</label>
                    <input 
                        type="text" 
                        className="w-full bg-gray-950 border border-gray-600 rounded-lg px-3 py-2 text-white focus:border-sky-500 outline-none text-sm"
                        value={activeSession.profile.contactRole}
                        onChange={e => updateActiveSessionProfile({ contactRole: e.target.value })}
                        placeholder="Role"
                    />
                </div>
                 <div>
                    <label className="text-[10px] font-bold text-sky-200 uppercase block mb-1 flex items-center gap-1">Contact LinkedIn <span className="text-sky-500 text-[8px] bg-sky-900/20 px-1 rounded">CRAWL</span></label>
                    <input 
                        type="text" 
                        className="w-full bg-gray-950 border border-gray-600 rounded-lg px-3 py-2 text-white focus:border-sky-500 outline-none text-sm"
                        value={activeSession.profile.linkedInUrl || ''}
                        onChange={e => updateActiveSessionProfile({ linkedInUrl: e.target.value })}
                        placeholder="LinkedIn URL"
                    />
                </div>
                <div>
                    <label className="text-[10px] font-bold text-sky-200 uppercase block mb-1 flex items-center gap-1">Website <span className="text-sky-500 text-[8px] bg-sky-900/20 px-1 rounded">CRAWL</span></label>
                    <input 
                        type="text" 
                        className="w-full bg-gray-950 border border-gray-600 rounded-lg px-3 py-2 text-white focus:border-sky-500 outline-none text-sm"
                        value={activeSession.profile.websiteUrl || ''}
                        onChange={e => updateActiveSessionProfile({ websiteUrl: e.target.value })}
                        placeholder="URL"
                    />
                </div>
            </div>
            
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4 mt-4">
                 <div>
                    <label className="text-[10px] font-bold text-sky-200 uppercase block mb-1">Short Description (Key Info)</label>
                    <textarea 
                        className="w-full bg-gray-950 border border-gray-600 rounded-lg px-3 py-2 text-white focus:border-sky-500 outline-none text-sm resize-none h-10 overflow-hidden placeholder-gray-500"
                        value={activeSession.profile.shortDescription || ''}
                        onChange={e => updateActiveSessionProfile({ shortDescription: e.target.value })}
                        placeholder="e.g. Inquiry for jelly beans for a corporate event."
                    />
                </div>
                <div>
                    <label className="text-[10px] font-bold text-sky-200 uppercase block mb-1">Occasion / Goal</label>
                    <input 
                        type="text" 
                        className="w-full bg-gray-950 border border-gray-600 rounded-lg px-3 py-2 text-white focus:border-sky-500 outline-none text-sm"
                        value={activeSession.profile.occasion}
                        onChange={e => updateActiveSessionProfile({ occasion: e.target.value })}
                        placeholder="e.g. Brand Refresh"
                    />
                </div>
            </div>
        </div>

        {/* Results Area (Content preserved) */}
        <div className="min-h-[500px]">
            {deepDiveData && deepDiveData.strategicInsight ? (
                <div className="grid grid-cols-1 lg:grid-cols-3 gap-6 animate-fade-in">
                    {/* ... (Existing Results) ... */}
                    <div className="lg:col-span-2 space-y-6">
                        <div className="flex items-center justify-between border-b border-gray-800 pb-2">
                            <h3 className="text-sm font-bold text-gray-400 uppercase tracking-widest">Strategic Insight</h3>
                            <span className="text-xs text-gray-600">Deep Analysis</span>
                        </div>
                        {/* 1. Market Intelligence */}
                        <div className="bg-gray-900 border border-gray-800 rounded-2xl p-6 hover:border-gray-700 transition-all shadow-lg">
                            <h4 className="text-sm font-bold text-sky-400 uppercase mb-4 flex items-center">
                                <span className="w-2 h-2 bg-sky-500 rounded-full mr-2"></span> Market Intelligence
                            </h4>
                            <div className="space-y-4">
                                <p className="text-white font-medium text-lg border-l-4 border-sky-500 pl-4 leading-relaxed">
                                    "{deepDiveData.strategicInsight.marketIntelligence?.keyInsight}"
                                </p>
                                <div className="grid grid-cols-3 gap-4 mt-4">
                                    <div className="bg-gray-950 p-3 rounded-lg border border-gray-800">
                                        <div className="text-[10px] text-gray-500 uppercase font-bold">Revenue</div>
                                        <div className="text-sm text-green-400 font-bold">{deepDiveData.strategicInsight.marketIntelligence?.revenueTrajectory}</div>
                                    </div>
                                    <div className="bg-gray-950 p-3 rounded-lg border border-gray-800">
                                        <div className="text-[10px] text-gray-500 uppercase font-bold">Workforce</div>
                                        <div className="text-sm text-yellow-400 font-bold">{deepDiveData.strategicInsight.marketIntelligence?.workforceDynamics}</div>
                                    </div>
                                    <div className="bg-gray-950 p-3 rounded-lg border border-gray-800">
                                        <div className="text-[10px] text-gray-500 uppercase font-bold">Pain Point</div>
                                        <div className="text-sm text-red-400 font-bold truncate" title={deepDiveData.strategicInsight.marketIntelligence?.painPoint}>{deepDiveData.strategicInsight.marketIntelligence?.painPoint}</div>
                                    </div>
                                </div>
                            </div>
                        </div>
                        {/* 2. Financial & Strategic Health Check */}
                        {deepDiveData.strategicInsight.financialHealthCheck && (
                            <div className="bg-slate-900 border border-cyan-500/30 rounded-2xl p-6 hover:border-cyan-500/50 transition-all shadow-lg shadow-cyan-900/10">
                                <h4 className="text-sm font-bold text-cyan-400 uppercase mb-4 flex items-center"><span className="w-2 h-2 bg-cyan-500 rounded-full mr-2"></span> Financial & Strategic Health Check</h4>
                                {/* Strategic Pillars */}
                                <div className="mb-6"><h5 className="text-[10px] font-bold text-gray-400 uppercase mb-3">Top 3 Strategic Pillars (North Star)</h5><div className="grid grid-cols-1 md:grid-cols-3 gap-3">{Array.isArray(deepDiveData.strategicInsight.financialHealthCheck.strategicPillars) && deepDiveData.strategicInsight.financialHealthCheck.strategicPillars.map((pillar, i) => (<div key={i} className="bg-slate-950 p-3 rounded-xl border border-slate-800"><div className="text-xs font-bold text-white mb-1 truncate" title={pillar.goal}>{pillar.goal}</div><div className="text-[10px] text-cyan-400">Pitch: {pillar.merchTranslation}</div></div>))}</div></div>
                                {/* YoY Performance */}
                                <div className="grid grid-cols-1 md:grid-cols-2 gap-6 mb-6"><div className="bg-slate-950/50 p-4 rounded-xl border border-slate-800"><div className="flex justify-between items-center mb-2"><span className="text-[10px] font-bold text-gray-500 uppercase">Revenue Trend</span><span className="text-xs font-bold text-green-400">{deepDiveData.strategicInsight.financialHealthCheck.financialPerformance?.revenueTrend}</span></div><div className="text-xs text-gray-400 italic">"{deepDiveData.strategicInsight.financialHealthCheck.financialPerformance?.revenueImplication}"</div></div><div className="bg-slate-950/50 p-4 rounded-xl border border-slate-800"><div className="flex justify-between items-center mb-2"><span className="text-[10px] font-bold text-gray-500 uppercase">Workforce Delta</span><span className="text-xs font-bold text-yellow-400">{deepDiveData.strategicInsight.financialHealthCheck.financialPerformance?.workforceDelta}</span></div><div className="text-xs text-red-300 font-bold">{deepDiveData.strategicInsight.financialHealthCheck.financialPerformance?.workforceSignal}</div></div></div>
                                {/* CEO's Risk */}
                                <div className="bg-red-900/10 border border-red-900/30 rounded-xl p-4 flex items-start gap-3"><div className="mt-1 min-w-[20px]">⚠️</div><div><span className="text-[10px] font-bold text-red-400 uppercase block mb-1">CEO's Top Risk Analysis</span><p className="text-sm text-white font-medium mb-1">{deepDiveData.strategicInsight.financialHealthCheck.riskAnalysis?.topRisk}</p><p className="text-xs text-gray-400">Mitigation Pitch: {deepDiveData.strategicInsight.financialHealthCheck.riskAnalysis?.pitchAngle}</p></div></div>
                            </div>
                        )}
                        {/* 3. Psych Profile & Levers Grid */}
                        <div className="grid grid-cols-1 md:grid-cols-2 gap-6"><div className="bg-gray-900 border border-gray-800 rounded-2xl p-6 hover:border-gray-700 transition-all shadow-lg"><div className="flex justify-between items-start mb-4"><h4 className="text-sm font-bold text-purple-400 uppercase flex items-center"><span className="w-2 h-2 bg-purple-500 rounded-full mr-2"></span> Psych Profile</h4><span className="bg-purple-900/40 text-purple-300 text-xs font-bold px-2 py-1 rounded border border-purple-500/30">{deepDiveData.strategicInsight.psychologicalProfile?.discArchetype}</span></div><div className="space-y-3"><div className="text-sm text-white"><span className="text-gray-500 font-bold text-xs uppercase block">Core Theme</span>{deepDiveData.strategicInsight.psychologicalProfile?.marketingInsights?.coreTheme}</div><div className="bg-gray-950 p-3 rounded-xl border border-gray-800/50"><div className="text-[10px] text-gray-500 uppercase font-bold mb-2">Biases to Leverage</div><div className="flex flex-wrap gap-2">{deepDiveData.strategicInsight.psychologicalProfile?.biases?.map((bias, i) => (<span key={i} className="text-[10px] bg-gray-800 text-gray-300 px-2 py-1 rounded border border-gray-700">{bias}</span>))}</div></div></div></div><div className="bg-gray-900 border border-gray-800 rounded-2xl p-6 hover:border-gray-700 transition-all shadow-lg"><h4 className="text-sm font-bold text-green-400 uppercase mb-4 flex items-center"><span className="w-2 h-2 bg-green-500 rounded-full mr-2"></span> Strategy Levers</h4><div className="space-y-3 text-sm"><div><span className="text-xs text-gray-500 font-bold block">Regulatory</span><span className="text-gray-300">{deepDiveData.strategicInsight.strategyLevers?.regulatoryEnvironment}</span></div><div><span className="text-xs text-gray-500 font-bold block">Sustainability</span><span className="text-gray-300">{deepDiveData.strategicInsight.strategyLevers?.sustainabilityLevers}</span></div></div></div></div>
                         {/* 5. Day-In-The-Life Simulation */}
                         {deepDiveData.strategicInsight.dayInTheLife && (<div className="bg-gray-900 border border-indigo-500/50 rounded-2xl p-6 hover:border-indigo-500 transition-all shadow-lg shadow-indigo-900/10"><div className="flex justify-between items-start mb-4"><h4 className="text-sm font-bold text-indigo-400 uppercase flex items-center"><span className="text-lg mr-2">🕰️</span> The "Day-in-the-Life" Simulation</h4>{deepDiveData.strategicInsight.dayInTheLife.cognitiveLoad && (<span className={`text-[10px] font-bold px-2 py-1 rounded border uppercase ${deepDiveData.strategicInsight.dayInTheLife.cognitiveLoad.toLowerCase().includes('high') ? 'bg-red-900/30 text-red-300 border-red-500/30' : 'bg-green-900/30 text-green-300 border-green-500/30'}`}>{deepDiveData.strategicInsight.dayInTheLife.cognitiveLoad} Load</span>)}</div><div className="bg-gray-950/50 rounded-xl p-4 border border-gray-800 mb-4"><p className="text-white italic text-sm leading-relaxed">"{deepDiveData.strategicInsight.dayInTheLife.narrative}"</p></div><div className="grid grid-cols-1 md:grid-cols-2 gap-4 mb-4">{deepDiveData.strategicInsight.dayInTheLife.redZone && (<div className="bg-red-900/10 border border-red-900/50 p-3 rounded-lg flex items-center gap-3"><div className="w-8 h-8 rounded-full bg-red-900/30 flex items-center justify-center text-red-500 font-bold text-xs">NO</div><div><div className="text-[10px] text-red-400 font-bold uppercase">Red Zone (Chaos)</div><div className="text-xs text-white">{deepDiveData.strategicInsight.dayInTheLife.redZone}</div></div></div>)}{deepDiveData.strategicInsight.dayInTheLife.greenZone && (<div className="bg-green-900/10 border border-green-900/50 p-3 rounded-lg flex items-center gap-3"><div className="w-8 h-8 rounded-full bg-green-900/30 flex items-center justify-center text-green-500 font-bold text-xs">GO</div><div><div className="text-[10px] text-green-400 font-bold uppercase">Green Zone (Admin)</div><div className="text-xs text-white">{deepDiveData.strategicInsight.dayInTheLife.greenZone}</div></div></div>)}</div><div className="grid grid-cols-1 md:grid-cols-3 gap-4 border-t border-gray-800 pt-4"><div><span className="text-[10px] font-bold text-gray-500 uppercase block mb-1">The Morning Chaos</span><p className="text-xs text-gray-300">{deepDiveData.strategicInsight.dayInTheLife.morningChaos}</p></div><div><span className="text-[10px] font-bold text-gray-500 uppercase block mb-1">The Decision Filter</span><p className="text-xs text-gray-300">{deepDiveData.strategicInsight.dayInTheLife.decisionFilter}</p></div><div><span className="text-[10px] font-bold text-gray-500 uppercase block mb-1">The Pitch Pivot</span><p className="text-xs text-indigo-300 font-bold">{deepDiveData.strategicInsight.dayInTheLife.pitchPivot}</p></div></div></div>)}
                        {/* 4. Brand Messaging */}
                        {deepDiveData.strategicInsight.brandMessaging && (<div className="bg-gray-900 border border-orange-500/50 rounded-2xl p-6 hover:border-orange-500 transition-all shadow-lg shadow-orange-900/10"><h4 className="text-sm font-bold text-orange-400 uppercase mb-4 flex items-center"><span className="w-2 h-2 bg-orange-500 rounded-full mr-2"></span> Brand Messaging Architecture</h4><div className="grid grid-cols-1 md:grid-cols-2 gap-8"><div><h5 className="text-xs font-bold text-white uppercase mb-3 flex items-center">🏛️ The Professional Suite</h5><ul className="space-y-2">{Array.isArray(deepDiveData.strategicInsight.brandMessaging.professional) && deepDiveData.strategicInsight.brandMessaging.professional.map((slogan, i) => (<li key={i} className="text-sm text-gray-300 border-l-2 border-orange-500/30 pl-3 py-1">"{slogan}"</li>))}</ul></div><div><h5 className="text-xs font-bold text-white uppercase mb-3 flex items-center">⚡️ The Wit & Personality Suite</h5><ul className="space-y-2">{Array.isArray(deepDiveData.strategicInsight.brandMessaging.witty) && deepDiveData.strategicInsight.brandMessaging.witty.map((slogan, i) => (<li key={i} className="text-sm text-gray-300 border-l-2 border-yellow-500/30 pl-3 py-1">"{slogan}"</li>))}</ul></div></div></div>)}
                    </div>
                    {/* RIGHT PANEL (1/3 Width) */}
                    <div className="lg:col-span-1 space-y-6">
                        <div className="flex items-center justify-between border-b border-gray-800 pb-2"><h3 className="text-sm font-bold text-gray-400 uppercase tracking-widest">Actionable Context</h3><span className="text-xs text-gray-600">Immediate Steps</span></div>
                        {/* 5. Event Calendar */}
                        <div className="bg-gray-900 border border-gray-800 rounded-2xl p-5 hover:border-gray-700 transition-all shadow-lg"><h4 className="text-sm font-bold text-yellow-400 uppercase mb-3 flex items-center"><span className="w-2 h-2 bg-yellow-500 rounded-full mr-2"></span> Key Dates</h4><div className="mb-4 space-y-2"><div className="flex justify-between items-center text-xs border-b border-gray-800 pb-1"><span className="text-gray-500">Season</span><span className="text-white font-medium">{deepDiveData.actionableContext.eventCalendar?.seasonalFocus}</span></div><div className="flex justify-between items-center text-xs border-b border-gray-800 pb-1"><span className="text-gray-500">Buying Cycle</span><span className="text-white font-medium">{deepDiveData.actionableContext.eventCalendar?.buyingCycles}</span></div></div><div className="bg-gray-950 p-3 rounded-lg"><div className="text-[10px] text-gray-500 uppercase font-bold mb-2">Upcoming Events</div><ul className="space-y-2">{deepDiveData.actionableContext.eventCalendar?.upcomingEvents?.map((evt, i) => (<li key={i} className="text-[10px] text-gray-300 flex items-start gap-2"><span className="text-yellow-500 mt-0.5">📅</span> {evt}</li>))}</ul></div></div>
                        {/* 6. Product Collection */}
                        <div className="bg-gray-900 border border-gray-800 rounded-2xl p-5 hover:border-gray-700 transition-all shadow-lg h-fit"><h4 className="text-sm font-bold text-blue-400 uppercase mb-4 flex items-center"><span className="w-2 h-2 bg-blue-500 rounded-full mr-2"></span> Curated Kit (20)</h4><div className="space-y-4 max-h-[500px] overflow-y-auto pr-1 custom-scrollbar">{[{ title: 'Compliance & Safety', items: deepDiveData.actionableContext.productCollection?.complianceKit, icon: '🛠' },{ title: 'Event & Engagement', items: deepDiveData.actionableContext.productCollection?.eventKit, icon: '📆' },{ title: 'Recruitment & Retention', items: deepDiveData.actionableContext.productCollection?.recruitmentKit, icon: '📈' },{ title: 'Seasonal & Regional', items: deepDiveData.actionableContext.productCollection?.seasonalKit, icon: '🌏' }].map((kit, idx) => (<div key={idx} className="bg-gray-950/50 rounded-lg p-3"><h5 className="text-[10px] font-bold text-gray-400 mb-2 flex items-center uppercase tracking-wider"><span className="mr-2 text-base">{kit.icon}</span> {kit.title}</h5><ul className="space-y-1.5 border-l-2 border-gray-800 pl-3">{kit.items?.map((item, i) => (<li key={i} onClick={() => onProductSelect(item.split(' - ')[0])} className="text-[11px] text-gray-400 leading-tight hover:text-white transition-colors cursor-pointer hover:bg-gray-800/50 rounded px-1 -ml-1 py-0.5">{item}</li>))}</ul></div>))}</div></div>
                    </div>

                    {/* 7. Visual War Room */}
                    {deepDiveData.visualWarRoom && (
                        <div className="lg:col-span-3 space-y-6 mt-6">
                            <div className="flex items-center justify-between border-b border-gray-800 pb-2">
                                <h3 className="text-sm font-bold text-gray-400 uppercase tracking-widest">Section 10: The Visual War Room</h3>
                                <span className="text-xs text-gray-600">Graphics & Slide Deck Export</span>
                            </div>
                            
                            <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
                                {/* 10A. Ecosystem Map */}
                                <div className="bg-gray-900 border border-gray-800 rounded-2xl p-6 hover:border-gray-700 transition-all shadow-lg">
                                    <h4 className="text-sm font-bold text-emerald-400 uppercase mb-4 flex items-center">
                                        <span className="w-2 h-2 bg-emerald-500 rounded-full mr-2"></span> 10A. Ecosystem & Influence Map
                                    </h4>
                                    <Mermaid chart={deepDiveData.visualWarRoom.ecosystemMap} />
                                </div>

                                {/* 10D. Financial Metrics */}
                                <div className="bg-gray-900 border border-gray-800 rounded-2xl p-6 hover:border-gray-700 transition-all shadow-lg">
                                    <h4 className="text-sm font-bold text-blue-400 uppercase mb-4 flex items-center">
                                        <span className="w-2 h-2 bg-blue-500 rounded-full mr-2"></span> 10D. Quick-Glance Financial Metrics
                                    </h4>
                                    <div className="space-y-4">
                                        <div className="grid grid-cols-2 gap-4">
                                            <div className="bg-gray-950 p-3 rounded-xl border border-gray-800">
                                                <div className="text-[10px] text-gray-500 uppercase font-bold mb-1">LTV Potential</div>
                                                <div className={`text-sm font-bold ${deepDiveData.visualWarRoom.financialMetrics.ltvPotential === 'High' ? 'text-green-400' : deepDiveData.visualWarRoom.financialMetrics.ltvPotential === 'Med' ? 'text-yellow-400' : 'text-red-400'}`}>
                                                    {deepDiveData.visualWarRoom.financialMetrics.ltvPotential}
                                                </div>
                                            </div>
                                            <div className="bg-gray-950 p-3 rounded-xl border border-gray-800">
                                                <div className="text-[10px] text-gray-500 uppercase font-bold mb-1">Barrier to Entry</div>
                                                <div className={`text-sm font-bold ${deepDiveData.visualWarRoom.financialMetrics.barrierToEntry === 'Low' ? 'text-green-400' : deepDiveData.visualWarRoom.financialMetrics.barrierToEntry === 'Med' ? 'text-yellow-400' : 'text-red-400'}`}>
                                                    {deepDiveData.visualWarRoom.financialMetrics.barrierToEntry}
                                                </div>
                                            </div>
                                        </div>
                                        <div className="bg-gray-950 p-4 rounded-xl border border-gray-800">
                                            <div className="text-[10px] text-gray-500 uppercase font-bold mb-2">Competitor Threat</div>
                                            <p className="text-xs text-gray-300 leading-relaxed">{deepDiveData.visualWarRoom.financialMetrics.competitorThreat}</p>
                                        </div>
                                        <div className="bg-blue-900/20 border border-blue-500/30 p-4 rounded-xl">
                                            <div className="text-[10px] text-blue-400 uppercase font-bold mb-1">Trojan Horse Entry Item</div>
                                            <p className="text-sm text-white font-bold">{deepDiveData.visualWarRoom.financialMetrics.trojanHorseItem}</p>
                                        </div>
                                    </div>
                                </div>
                            </div>

                            {/* 10B. 12-Month Calendar Cycle */}
                            <div className="bg-gray-900 border border-gray-800 rounded-2xl p-6 hover:border-gray-700 transition-all shadow-lg">
                                <h4 className="text-sm font-bold text-yellow-400 uppercase mb-4 flex items-center">
                                    <span className="w-2 h-2 bg-yellow-500 rounded-full mr-2"></span> 10B. 12-Month Calendar Cycle (Visual Heatmap)
                                </h4>
                                <div className="overflow-x-auto">
                                    <table className="w-full text-left text-xs">
                                        <thead>
                                            <tr className="border-b border-gray-800">
                                                <th className="pb-3 font-bold text-gray-500 uppercase">Month</th>
                                                <th className="pb-3 font-bold text-gray-500 uppercase">Industry Cycle</th>
                                                <th className="pb-3 font-bold text-gray-500 uppercase">Merch Action</th>
                                                <th className="pb-3 font-bold text-gray-500 uppercase">Psych Trigger</th>
                                                <th className="pb-3 font-bold text-gray-500 uppercase">Boardroom Agent</th>
                                            </tr>
                                        </thead>
                                        <tbody className="divide-y divide-gray-800/50">
                                            {deepDiveData.visualWarRoom.calendarHeatmap.map((item, i) => (
                                                <tr key={i} className="hover:bg-gray-800/30 transition-colors">
                                                    <td className="py-3 font-bold text-white flex items-center gap-2">
                                                        {item.status === 'high' ? '🟢' : item.status === 'planning' ? '🟡' : '🔴'}
                                                        {item.month}
                                                    </td>
                                                    <td className="py-3 text-gray-300">{item.cycle}</td>
                                                    <td className="py-3 text-gray-300">{item.action}</td>
                                                    <td className="py-3 text-gray-300">{item.trigger}</td>
                                                    <td className="py-3 text-sky-400 font-medium">{item.agent}</td>
                                                </tr>
                                            ))}
                                        </tbody>
                                    </table>
                                </div>
                            </div>

                            {/* 10C. Slide Deck Export */}
                            <div className="bg-gray-900 border border-gray-800 rounded-2xl p-6 hover:border-gray-700 transition-all shadow-lg">
                                <div className="flex justify-between items-center mb-4">
                                    <h4 className="text-sm font-bold text-purple-400 uppercase flex items-center">
                                        <span className="text-lg mr-2">🖥️</span> 10C. Notebook LM / Slide Deck Export
                                    </h4>
                                    <button 
                                        onClick={() => {
                                            if (deepDiveData.visualWarRoom?.slideDeckExport) {
                                                navigator.clipboard.writeText(deepDiveData.visualWarRoom.slideDeckExport);
                                                alert("Slide deck export copied to clipboard!");
                                            }
                                        }}
                                        className="text-[10px] bg-purple-900/30 text-purple-300 border border-purple-500/30 px-3 py-1 rounded-lg hover:bg-purple-900/50 transition-all"
                                    >
                                        Copy Markdown
                                    </button>
                                </div>
                                <div className="bg-gray-950 p-6 rounded-xl border border-gray-800 prose prose-invert prose-sm max-w-none">
                                    <Markdown>{deepDiveData.visualWarRoom.slideDeckExport}</Markdown>
                                </div>
                            </div>
                        </div>
                    )}
                </div>
            ) : (
                <div className="h-full flex flex-col items-center justify-center border-2 border-dashed border-gray-800 rounded-3xl bg-gray-900/20 p-20 text-center opacity-50">
                    <div className="w-20 h-20 bg-gray-800/50 rounded-full flex items-center justify-center mb-6">
                        <svg className="w-10 h-10 text-gray-600" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z" /></svg>
                    </div>
                    <h3 className="text-2xl font-bold text-gray-300 mb-2">Discovery Workspace</h3>
                    <p className="text-gray-500 max-w-md mx-auto">Create a new analysis above or select a saved session to view the Strategic Attack Plan.</p>
                </div>
            )}
        </div>
    </div>
  );
};

export default DiscoveryDashboard;
