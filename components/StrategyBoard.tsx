
import React, { useState, useEffect } from 'react';
import { StrategySession, ClientProfile, StrategyEmail } from '../types';
import { generateAccountStrategy, refineStrategyPoint, generateWingmanResponse } from '../services/geminiService';
import { generateStrategyPDF } from '../services/pdfService';
import CyberLoading from './CyberLoading';
import { useProject } from '../context/ProjectContext';

interface StrategyBoardProps {
  sessions: StrategySession[];
  onUpdateSessions: (sessions: StrategySession[]) => void;
  autoFillData: ClientProfile | null;
  onCreatePresentation?: (data: any) => void;
  onCreateQuickVisual?: (data: any) => void;
}

const STRATEGY_THEMES = [
    { name: 'Insight', border: 'border-sky-500/50', text: 'text-sky-400', bg: 'bg-sky-500', soft: 'bg-sky-900/10', icon: '⚡️' },
    { name: 'Roadmap', border: 'border-purple-500/50', text: 'text-purple-400', bg: 'bg-purple-500', soft: 'bg-purple-900/10', icon: '🗺' },
    { name: 'Comms', border: 'border-pink-500/50', text: 'text-pink-400', bg: 'bg-pink-500', soft: 'bg-pink-900/10', icon: '✉️' },
    { name: 'Product', border: 'border-emerald-500/50', text: 'text-emerald-400', bg: 'bg-emerald-500', soft: 'bg-emerald-900/10', icon: '📦' }
];

const StrategyBoard: React.FC<StrategyBoardProps> = ({ sessions, onUpdateSessions, autoFillData, onCreatePresentation, onCreateQuickVisual }) => {
  const [activeSessionId, setActiveSessionId] = useState<string>(sessions?.[0]?.id || '');
  const [isGenerating, setIsGenerating] = useState(false);
  const [selectedStatus, setSelectedStatus] = useState<'TARGET' | 'PENDING' | 'WON' | 'LOST'>('TARGET');
  
  // Project Context for System Harvest
  const { setProjectData } = useProject();

  // Refinement states
  const [refiningId, setRefiningId] = useState<number | null>(null);
  const [refineInputs, setRefineInputs] = useState<{ [key: number]: string }>({});
  const [showRefineInput, setShowRefineInput] = useState<{ [key: number]: boolean }>({});

  // Wingman State
  const [wingmanQuery, setWingmanQuery] = useState('');
  const [wingmanResponse, setWingmanResponse] = useState<string | null>(null);
  const [isWingmanThinking, setIsWingmanThinking] = useState(false);

  useEffect(() => {
    if (!sessions || sessions.length === 0) {
        const initId = `strat_${Date.now()}`;
        const newSession: StrategySession = {
            id: initId,
            name: 'Strategy 1',
            inputs: {
                companyName: autoFillData?.companyName || '',
                contactName: autoFillData?.contactName || '',
                contactRole: autoFillData?.contactRole || '',
                clientLocation: autoFillData?.clientLocation || '',
                websiteUrl: autoFillData?.websiteUrl || '',
                companyLinkedIn: autoFillData?.companyLinkedIn || '',
                linkedInUrl: autoFillData?.linkedInUrl || '',
                industry: autoFillData?.industry || '',
                occasion: '',
                inquiredProducts: [],
                strategyContext: autoFillData?.shortDescription || ''
            },
            data: {
                roadmap: [],
                externalIntelligence: undefined,
                toolkit: undefined
            }
        };
        onUpdateSessions([newSession]);
        setActiveSessionId(initId);
    }
  }, [sessions, onUpdateSessions, autoFillData]);

  const activeSession = sessions.find(s => s.id === activeSessionId) || sessions?.[0];

  if (!activeSession || !activeSession.inputs) {
      return (
        <div className="flex flex-col items-center justify-center min-h-[400px] text-gray-400">
            <div className="w-8 h-8 border-2 border-sky-500 border-t-transparent rounded-full animate-spin mb-4"></div>
            <p>Initializing Strategy Board...</p>
        </div>
      );
  }

  const updateInputs = (updates: Partial<ClientProfile>) => {
      const newSessions = sessions.map(s => s.id === activeSession.id ? { ...s, inputs: { ...s.inputs, ...updates } } : s);
      onUpdateSessions(newSessions);
  };

  const handleGenerate = async () => {
      if (!activeSession?.inputs?.companyName) {
          alert("Company name is required to generate a strategy.");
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

          const res = await generateAccountStrategy(activeSession.inputs, selectedStatus);
          
          // --- SYSTEM HARVEST: UPDATE MASTER RECORD ---
          if (res.systemDataHarvest) {
              setProjectData({
                  keyInsight: res.systemDataHarvest.keyInsight,
                  visualTheme: res.systemDataHarvest.visualTheme,
                  recommendedProducts: res.systemDataHarvest.recommendedProducts,
                  emailHook: res.systemDataHarvest.emailHook,
                  clientName: activeSession.inputs.companyName,
                  contactName: activeSession.inputs.contactName,
                  contactRole: activeSession.inputs.contactRole,
                  industry: activeSession.inputs.industry
              });
          }

          onUpdateSessions(sessions.map(s => s.id === activeSession.id ? { ...s, data: res } : s));
      } catch (e) { alert("Strategy generation failed. Please try again."); }
      finally { setIsGenerating(false); }
  };

  const handleRefine = async (idx: number, instruction: string) => {
      if (!instruction || !activeSession?.inputs) return;
      setRefiningId(idx);
      try {
          const point = activeSession.data.roadmap[idx];
          const newDetails = await refineStrategyPoint(activeSession.inputs, point.phase, point.details, instruction);
          
          const newRoadmap = [...activeSession.data.roadmap];
          newRoadmap[idx] = { ...point, details: newDetails };
          
          onUpdateSessions(sessions.map(s => s.id === activeSession.id ? { ...s, data: { ...s.data, roadmap: newRoadmap } } : s));
          setRefineInputs(prev => ({ ...prev, [idx]: '' }));
          setShowRefineInput(prev => ({ ...prev, [idx]: false }));
      } catch (e) {
          alert("Failed to refine.");
      } finally {
          setRefiningId(null);
      }
  };

  const handleDownload = () => {
      if(activeSession.data.roadmap.length > 0) generateStrategyPDF(activeSession.data.roadmap, activeSession.inputs, selectedStatus, activeSession.data.externalIntelligence, activeSession.data.clientRealityBanner);
  };

  const handleCreatePresentation = () => {
      if (onCreatePresentation && activeSession.data.handoverPacket) {
          const handover = activeSession.data.handoverPacket;
          onCreatePresentation({
              clientName: handover.projectContext.company,
              projectName: handover.projectContext.projectName,
              targetContact: `${handover.projectContext.contact} - ${handover.projectContext.role}`,
              projectContext: activeSession.inputs.strategyContext,
              externalDataSummary: handover.externalDataSnippet,
              handoverPacket: handover,
              strategySummary: JSON.stringify(handover)
          });
      }
  };

  const handleCreateQuickVisual = () => {
      if (onCreateQuickVisual && activeSession.data.visualHandoverPacket) {
          const vHandover = activeSession.data.visualHandoverPacket;
          onCreateQuickVisual({
              companyName: activeSession.inputs.companyName,
              contactName: activeSession.inputs.contactName,
              sceneDescription: `${vHandover.visualSceneContext.sceneDescription}\n\nLighting: ${vHandover.visualSceneContext.lightingMood}\nProps: ${vHandover.visualSceneContext.propSuggestions}`
          });
      }
  };

  const handleAutoFill = () => {
      if (autoFillData) {
          updateInputs({
              companyName: autoFillData.companyName,
              clientLocation: autoFillData.clientLocation,
              websiteUrl: autoFillData.websiteUrl,
              companyLinkedIn: autoFillData.companyLinkedIn,
              contactName: autoFillData.contactName,
              contactRole: autoFillData.contactRole,
              linkedInUrl: autoFillData.linkedInUrl,
              industry: autoFillData.industry,
              strategyContext: autoFillData.shortDescription
          });
      } else {
          alert("No Discovery data available to auto-fill.");
      }
  };

  const handleNewTab = () => {
      const newId = `strat_${Date.now()}`;
      const defaultInputs = sessions.length > 0 && sessions[0].inputs 
        ? { ...sessions[0].inputs } 
        : {
            companyName: autoFillData?.companyName || '',
            contactName: autoFillData?.contactName || '',
            contactRole: autoFillData?.contactRole || '',
            clientLocation: autoFillData?.clientLocation || '',
            websiteUrl: autoFillData?.websiteUrl || '',
            companyLinkedIn: autoFillData?.companyLinkedIn || '',
            linkedInUrl: autoFillData?.linkedInUrl || '',
            industry: autoFillData?.industry || '',
            occasion: '',
            inquiredProducts: [],
            strategyContext: autoFillData?.shortDescription || ''
        };

      onUpdateSessions([...sessions, {
          id: newId,
          name: `Strategy ${sessions.length + 1}`,
          inputs: defaultInputs,
          data: { roadmap: [], externalIntelligence: undefined, toolkit: undefined }
      }]);
      setActiveSessionId(newId);
  };

  const handleWingmanSubmit = async () => {
      if(!wingmanQuery.trim() || !activeSession?.inputs) return;
      setIsWingmanThinking(true);
      setWingmanResponse(null);
      try {
          const strategyContext = {
              inputs: activeSession.inputs,
              roadmap: activeSession.data.roadmap,
              banner: activeSession.data.clientRealityBanner
          };
          const response = await generateWingmanResponse(activeSession.inputs, wingmanQuery, strategyContext);
          setWingmanResponse(response);
      } catch (e) {
          alert("Wingman failed to respond.");
      } finally {
          setIsWingmanThinking(false);
      }
  };

  const renderSmartDetails = (text: any) => {
      if (!text) return null;
      let safeText = String(text);
      
      const lines = safeText.split('\n').filter(l => l.trim() !== '');
      return (
          <div className="space-y-4 mt-2">
              {lines.map((line, idx) => {
                  const trimmed = line.trim();
                  
                  // Drafts / Blockquotes
                  if (trimmed.startsWith('>') || trimmed.startsWith('"Hi') || trimmed.toLowerCase().startsWith('subject:')) {
                      const content = trimmed.replace(/^>\s*/, '').replace(/^"/, '').replace(/"$/, '').replace(/\*\*/g, '');
                      const isSubject = content.toLowerCase().startsWith('subject:');
                      
                      return (
                          <div key={idx} className={`relative group transition-all ${isSubject ? 'mb-0 mt-4' : 'mt-0'}`}>
                              {isSubject ? (
                                  <div className="bg-gray-800 rounded-t-lg border border-gray-700 p-3 flex justify-between items-center">
                                      <span className="text-xs font-bold text-white uppercase tracking-wider">Email Header</span>
                                      <div className="text-gray-400 text-xs italic">{content}</div>
                                  </div>
                              ) : (
                                  <div className="bg-gray-900/80 backdrop-blur-sm border-x border-b border-gray-700 p-5 rounded-b-lg text-gray-300 text-sm leading-relaxed whitespace-pre-wrap shadow-inner relative">
                                      {content}
                                      <button 
                                        onClick={() => {navigator.clipboard.writeText(content); alert("Draft copied!")}}
                                        className="absolute top-2 right-2 opacity-0 group-hover:opacity-100 bg-gray-800 text-white text-[10px] px-2 py-1 rounded transition-opacity"
                                      >
                                          Copy Draft
                                      </button>
                                  </div>
                              )}
                          </div>
                      );
                  }

                  // Bullet Points
                  if (trimmed.startsWith('*')) {
                      return (
                          <div key={idx} className="flex gap-2 text-gray-300 text-sm pl-2">
                              <span className="text-sky-500">•</span>
                              <span>{trimmed.substring(1).trim().replace(/\*\*/g, '')}</span>
                          </div>
                      );
                  }

                  // Standard Paragraph
                  return (
                      <p key={idx} className="text-gray-300 text-sm leading-relaxed mb-2">
                          {trimmed.replace(/\*\*/g, '')}
                      </p>
                  );
              })}
          </div>
      );
  };

  const copyEmailDraft = (email: StrategyEmail) => {
      const text = `Subject: ${email.subject}\n\n${email.body}`;
      navigator.clipboard.writeText(text);
      alert("Email copied!");
  };

  const intelligence = activeSession.data.externalIntelligence;
  const handover = activeSession.data.handoverPacket;
  const visualHandover = activeSession.data.visualHandoverPacket;
  const realityBanner = activeSession.data.clientRealityBanner;
  const emailEngine = activeSession.data.emailEngine;
  const recommendedProducts = activeSession.data.systemDataHarvest?.recommendedProducts;

  return (
      <div className="space-y-6 animate-fade-in w-full max-w-[1400px] mx-auto pb-12">
          {isGenerating && <CyberLoading />}
          
          {/* Tabs Navigation */}
          <div className="flex items-center space-x-2 overflow-x-auto border-b border-gray-700 pb-1">
            {sessions.map(s => (
                <button 
                    key={s.id} 
                    onClick={() => setActiveSessionId(s.id)}
                    className={`px-4 py-2 text-sm font-medium rounded-t-lg transition-colors whitespace-nowrap ${activeSessionId === s.id ? 'bg-gray-800 text-white border-b-2 border-sky-500' : 'text-gray-400 hover:text-white'}`}
                >
                    {s.inputs?.companyName || s.name}
                </button>
            ))}
            <button onClick={handleNewTab} className="px-3 py-2 text-gray-500 hover:text-sky-400 hover:bg-sky-900/20 rounded-lg">+</button>
        </div>

        {/* Setup Configuration */}
        <div className="bg-gray-900/80 backdrop-blur-xl border border-gray-700 rounded-2xl p-6 shadow-xl">
            <div className="flex justify-between items-center mb-6">
                <h2 className="text-xl font-bold text-white flex items-center gap-2">
                    <span className="bg-purple-500/20 text-purple-400 p-1.5 rounded-lg">
                        <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 20l-5.447-2.724A1 1 0 013 16.382V5.618a1 1 0 011.447-.894L9 7m0 13l6-3m-6 3V7m6 10l4.553 2.276A1 1 0 0021 18.382V7.618a1 1 0 00-.553-.894L15 4m0 13V4m0 0L9 7" /></svg>
                    </span>
                    Strategic Setup
                </h2>
                <div className="flex gap-2">
                    <button onClick={handleAutoFill} className="text-xs bg-gray-800 hover:bg-gray-700 text-sky-400 px-3 py-2 rounded-lg border border-gray-700 flex items-center transition-colors">
                        Auto-Fill
                    </button>
                    <button onClick={handleDownload} disabled={activeSession.data.roadmap.length === 0} className="text-xs bg-gray-800 hover:bg-gray-700 text-white px-3 py-2 rounded-lg border border-gray-700 flex items-center transition-colors disabled:opacity-50">
                        Export PDF
                    </button>
                </div>
            </div>
            
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4 mb-6">
                <div>
                    <label className="text-[10px] font-bold text-sky-200 uppercase block mb-1">Company</label>
                    <input className="w-full bg-gray-950 border border-gray-600 rounded-lg p-3 text-white text-sm focus:border-sky-500 outline-none" value={activeSession.inputs.companyName} onChange={e => updateInputs({companyName: e.target.value})} placeholder="Company Name" />
                </div>
                 <div>
                    <label className="text-[10px] font-bold text-sky-200 uppercase block mb-1">Location</label>
                    <input className="w-full bg-gray-950 border border-gray-600 rounded-lg p-3 text-white text-sm focus:border-sky-500 outline-none" value={activeSession.inputs.clientLocation} onChange={e => updateInputs({clientLocation: e.target.value})} placeholder="e.g. Brisbane" />
                </div>
                <div className="lg:col-span-2">
                    <label className="text-[10px] font-bold text-sky-200 uppercase block mb-1">Website URL</label>
                    <input className="w-full bg-gray-950 border border-gray-600 rounded-lg p-3 text-white text-sm focus:border-sky-500 outline-none" value={activeSession.inputs.websiteUrl} onChange={e => updateInputs({websiteUrl: e.target.value})} placeholder="https://..." />
                </div>
            </div>

             <div className="grid grid-cols-1 md:grid-cols-2 gap-4 mb-6">
                <div>
                     <label className="text-[10px] font-bold text-sky-200 uppercase block mb-1">Contact Name</label>
                     <input className="w-full bg-gray-950 border border-gray-600 rounded-lg p-3 text-white text-sm focus:border-sky-500 outline-none" value={activeSession.inputs.contactName} onChange={e => updateInputs({contactName: e.target.value})} placeholder="Contact Name" />
                </div>
                <div>
                     <label className="text-[10px] font-bold text-sky-200 uppercase block mb-1">Contact Role</label>
                     <input className="w-full bg-gray-950 border border-gray-600 rounded-lg p-3 text-white text-sm focus:border-sky-500 outline-none" value={activeSession.inputs.contactRole} onChange={e => updateInputs({contactRole: e.target.value})} placeholder="Role" />
                </div>
            </div>

            <div className="mb-6">
                 <label className="text-[10px] font-bold text-sky-200 uppercase block mb-1">Inquiry / Context</label>
                 <textarea 
                    className="w-full bg-gray-950 border border-gray-600 rounded-lg p-3 text-white text-sm focus:border-sky-500 outline-none h-20 resize-none placeholder-gray-600" 
                    value={activeSession.inputs.strategyContext || ''} 
                    onChange={e => updateInputs({strategyContext: e.target.value})} 
                    placeholder="Provide inquiry details or previous deal context..." 
                 />
            </div>

            <div className="pt-6 border-t border-gray-700 flex flex-col md:flex-row gap-6 items-end">
                <div className="flex-grow w-full">
                    <label className="text-xs font-bold text-gray-400 uppercase block mb-3 tracking-wider">Select Client Status</label>
                    <div className="grid grid-cols-4 gap-3">
                        {['TARGET', 'PENDING', 'WON', 'LOST'].map(s => (
                            <button
                                key={s}
                                onClick={() => setSelectedStatus(s as any)}
                                className={`py-3 rounded-xl text-[10px] font-bold border transition-all duration-200
                                    ${selectedStatus === s 
                                        ? 'bg-sky-600 text-white border-sky-500 shadow-lg' 
                                        : 'bg-gray-950 text-gray-400 border-gray-700 hover:border-gray-500'
                                    }
                                `}
                            >
                                {s}
                            </button>
                        ))}
                    </div>
                </div>
                
                <button 
                    onClick={handleGenerate}
                    disabled={isGenerating || !activeSession.inputs.companyName}
                    className="w-full md:w-auto px-10 py-3 bg-gradient-to-r from-sky-600 to-purple-600 text-white font-bold rounded-xl shadow-xl hover:shadow-sky-500/20 transition-all flex items-center justify-center text-sm disabled:opacity-50 h-[46px]"
                >
                    Generate Narrative Strategy
                </button>
            </div>
        </div>

        {/* Strategic Results Rendering */}
        {(activeSession.data.roadmap.length > 0 || activeSession.data.debateTranscript) && (
            <div className="animate-fade-in-up space-y-8">
                
                {/* STEP 1: THE BOARDROOM DEBATE */}
                {activeSession.data.debateTranscript && (
                    <div className="bg-gray-900 border border-purple-500/30 rounded-2xl p-8 shadow-2xl relative overflow-hidden group">
                        <div className="absolute top-0 right-0 p-32 bg-purple-500/5 rounded-full blur-3xl -mr-16 -mt-16 group-hover:bg-purple-500/10 transition-colors"></div>
                        <h3 className="text-purple-400 font-bold text-xl uppercase mb-6 flex items-center relative z-10">
                            <span className="bg-purple-500/20 p-2 rounded-lg mr-3">🎙️</span>
                            Step 1: The Boardroom Debate (Internal Monologue)
                        </h3>
                        <div className="relative z-10 bg-black/40 border border-gray-800 rounded-xl p-6 max-h-[500px] overflow-y-auto custom-scrollbar">
                            <div className="text-gray-300 text-sm leading-relaxed whitespace-pre-wrap font-mono">
                                {activeSession.data.debateTranscript}
                            </div>
                        </div>
                        <div className="mt-4 flex items-center gap-2 text-[10px] text-gray-500 font-bold uppercase tracking-widest relative z-10">
                            <span className="w-2 h-2 bg-purple-500 rounded-full animate-pulse"></span>
                            Syndicate Deliberation Complete
                        </div>
                    </div>
                )}

                {/* PHASE 0: CLIENT REALITY BANNER */}
                {realityBanner && realityBanner.operationalProfile && (
                    <div className="bg-gradient-to-br from-amber-950/40 to-orange-900/20 border-l-4 border-amber-500 rounded-r-xl p-6 shadow-lg overflow-hidden">
                        <h3 className="text-amber-500 font-bold text-lg uppercase mb-6 flex items-center">
                            <span className="text-2xl mr-3">🕶️</span> 
                            PHASE 0: Client Operational Profile - {realityBanner.operationalProfile.contactName}
                        </h3>
                        
                        <div className="grid grid-cols-1 md:grid-cols-3 gap-8">
                            <div className="space-y-4">
                                <h4 className="text-amber-400 font-bold text-xs uppercase tracking-wider border-b border-amber-500/30 pb-1">1. THE DAILY GRIND</h4>
                                <div>
                                    <span className="text-[10px] text-gray-500 font-bold uppercase block mb-1">Morning Reality</span>
                                    <p className="text-sm text-gray-200 italic leading-snug">"{realityBanner.operationalProfile.dailyGrind?.morningReality}"</p>
                                </div>
                                <div className="grid grid-cols-2 gap-4">
                                    <div>
                                        <span className="text-[10px] text-gray-500 font-bold uppercase block mb-1">Admin Window</span>
                                        <p className="text-sm text-amber-200 font-mono">{realityBanner.operationalProfile.dailyGrind?.adminWindow}</p>
                                    </div>
                                    <div>
                                        <span className="text-[10px] text-gray-500 font-bold uppercase block mb-1">Cognitive Load</span>
                                        <p className="text-sm text-gray-200">{realityBanner.operationalProfile.dailyGrind?.cognitiveLoad}</p>
                                    </div>
                                </div>
                            </div>

                            <div className="space-y-4">
                                <h4 className="text-amber-400 font-bold text-xs uppercase tracking-wider border-b border-amber-500/30 pb-1">2. HOW TO WIN THE "YES"</h4>
                                <div>
                                    <span className="text-[10px] text-gray-500 font-bold uppercase block mb-1">Decision Style</span>
                                    <p className="text-sm text-gray-200">{realityBanner.operationalProfile.approvalPhysics?.decisionStyle}</p>
                                </div>
                                <div>
                                    <span className="text-[10px] text-gray-500 font-bold uppercase block mb-1">Presentation Pref</span>
                                    <p className="text-sm text-gray-200">{realityBanner.operationalProfile.approvalPhysics?.presentationPreference}</p>
                                </div>
                                <div className="bg-red-950/30 p-2 rounded border border-red-500/20">
                                    <span className="text-[10px] text-red-400 font-bold uppercase block mb-1">THE "KILL" FACTOR ☠️</span>
                                    <p className="text-xs text-red-200 italic">{realityBanner.operationalProfile.approvalPhysics?.killFactor}</p>
                                </div>
                            </div>

                            <div className="space-y-4">
                                <h4 className="text-amber-400 font-bold text-xs uppercase tracking-wider border-b border-amber-500/30 pb-1">3. KEY VIBE INTEL</h4>
                                <div>
                                    <span className="text-[10px] text-gray-500 font-bold uppercase block mb-1">Tone Guide</span>
                                    <p className="text-sm text-gray-200 leading-tight">{realityBanner.operationalProfile.keyVibeIntel?.toneGuide}</p>
                                </div>
                                <div>
                                    <span className="text-[10px] text-gray-500 font-bold uppercase block mb-1">Device Context</span>
                                    <p className="text-sm text-gray-200">{realityBanner.operationalProfile.keyVibeIntel?.deviceContext}</p>
                                </div>
                            </div>
                        </div>
                    </div>
                )}

                {/* OPPORTUNITY ANALYSIS & WILDCARD */}
                {intelligence && (
                    <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
                        <div className="bg-gray-900 border border-sky-500/30 rounded-2xl p-6 shadow-xl">
                            <h4 className="text-sm font-bold text-sky-400 uppercase mb-4 flex items-center">
                                <span className="text-lg mr-2">🧐</span> Opportunity Analysis
                            </h4>
                            <div className="text-gray-300 text-sm leading-relaxed whitespace-pre-wrap">
                                {intelligence.googleTrends?.insight}
                            </div>
                        </div>
                        <div className="bg-gray-900 border border-emerald-500/30 rounded-2xl p-6 shadow-xl">
                            <h4 className="text-sm font-bold text-emerald-400 uppercase mb-4 flex items-center">
                                <span className="text-lg mr-2">🎣</span> The Wildcard Hook
                            </h4>
                            <div className="text-gray-300 text-sm leading-relaxed whitespace-pre-wrap">
                                {intelligence.googleTrends?.action}
                            </div>
                        </div>
                    </div>
                )}

                {/* THE EXECUTION ROADMAP */}
                <div className="space-y-6">
                    <h3 className="text-xl font-bold text-white uppercase tracking-widest flex items-center">
                        <span className="w-8 h-1 bg-sky-500 mr-4"></span> Execution Roadmap
                    </h3>
                    
                    {activeSession.data.roadmap.map((point, i) => {
                        const theme = STRATEGY_THEMES[i % STRATEGY_THEMES.length];
                        return (
                            <div key={i} className={`bg-gray-900 border ${theme.border} rounded-2xl overflow-hidden group hover:shadow-2xl transition-all duration-300`}>
                                <div className={`px-6 py-4 ${theme.soft} border-b ${theme.border} flex justify-between items-center`}>
                                    <div className="flex items-center gap-3">
                                        <span className="text-xl">{theme.icon}</span>
                                        <div>
                                            <div className={`text-[10px] font-bold uppercase tracking-widest ${theme.text}`}>
                                                {point.phase}
                                            </div>
                                            <h3 className="text-white font-bold text-lg">{point.action}</h3>
                                        </div>
                                    </div>
                                    <button 
                                        onClick={() => setShowRefineInput(prev => ({...prev, [i]: !prev[i]}))} 
                                        className="text-gray-500 hover:text-white transition-colors"
                                    >
                                        <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M11 5H6a2 2 0 00-2 2v11a2 2 0 002 2h11a2 2 0 002-2v-5m-1.414-9.414a2 2 0 112.828 2.828L11.828 15H9v-2.828l8.586-8.586z" /></svg>
                                    </button>
                                </div>

                                <div className="p-6">
                                    {renderSmartDetails(point.details)}
                                    
                                    {showRefineInput[i] && (
                                        <div className="mt-6 pt-4 border-t border-gray-800 flex gap-2 animate-fade-in">
                                            <input 
                                                type="text" 
                                                className="flex-grow bg-gray-950 border border-gray-700 rounded-lg px-3 py-2 text-xs text-white focus:border-sky-500 outline-none"
                                                placeholder="Ask AI to adjust this narrative..."
                                                value={refineInputs[i] || ''}
                                                onChange={e => setRefineInputs(prev => ({...prev, [i]: e.target.value}))}
                                                disabled={refiningId === i}
                                            />
                                            <button 
                                                onClick={() => handleRefine(i, refineInputs[i])}
                                                disabled={!refineInputs[i] || refiningId === i}
                                                className="bg-sky-600 text-white px-4 py-2 rounded-lg text-xs font-bold disabled:opacity-50"
                                            >
                                                {refiningId === i ? '...' : 'Refine'}
                                            </button>
                                        </div>
                                    )}
                                </div>
                            </div>
                        );
                    })}
                </div>

                {/* THE CHAIRMAN'S FINAL OUTPUT */}
                {activeSession.data.toolkit?.crmExportBlock && (
                    <div className="bg-gray-900 border border-sky-500/30 rounded-2xl p-8 shadow-xl relative overflow-hidden group">
                        <div className="absolute top-0 left-0 p-32 bg-sky-500/5 rounded-full blur-3xl -ml-16 -mt-16 group-hover:bg-sky-500/10 transition-colors"></div>
                        <h3 className="text-sky-400 font-bold text-xl uppercase mb-6 flex items-center relative z-10">
                            <span className="bg-sky-500/20 p-2 rounded-lg mr-3">🎯</span>
                            Step 2: The Chairman's Final Strategy
                        </h3>
                        <div className="relative z-10 bg-black/40 border border-gray-800 rounded-xl p-6">
                            <p className="text-gray-200 text-lg font-medium leading-relaxed italic">
                                "{activeSession.data.toolkit.crmExportBlock}"
                            </p>
                        </div>
                    </div>
                )}

                {/* COMMUNICATION ENGINE */}
                {emailEngine && (
                    <div className="bg-gray-950 border border-indigo-500/30 rounded-2xl p-6 shadow-xl">
                         <h3 className="text-lg font-bold text-indigo-400 uppercase mb-6 flex items-center">
                            <span className="bg-indigo-500/20 text-indigo-400 p-1.5 rounded-lg mr-3 border border-indigo-500/30">📧</span>
                            Communication Suite (Phase 1 Outreach)
                        </h3>

                        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
                            {[
                                { style: 'The Enthusiast', label: 'Marketing / High I', key: 'twilioStyle', icon: '⚡️', color: 'indigo' },
                                { style: 'The Executive', label: 'Director / High D', key: 'directorStyle', icon: '📊', color: 'emerald' },
                                { style: 'The Partner', label: 'Ops / High S', key: 'operationalStyle', icon: '🤝', color: 'amber' }
                            ].map((opt) => {
                                const email = (emailEngine as any)[opt.key] as StrategyEmail;
                                if (!email) return null;
                                return (
                                    <div key={opt.key} className="bg-gray-900 border border-gray-800 rounded-xl p-5 hover:border-indigo-500/50 transition-colors flex flex-col h-full">
                                        <div className="mb-4">
                                            <div className="flex justify-between items-center mb-1">
                                                <span className={`text-[10px] font-bold text-white bg-${opt.color}-600 px-2 py-0.5 rounded`}>{opt.style}</span>
                                                <span className="text-[8px] text-gray-500 uppercase font-bold">{opt.label}</span>
                                            </div>
                                            <p className="text-[10px] text-gray-400 italic leading-tight">"{email.explanation}"</p>
                                        </div>
                                        <div className="bg-black/30 p-3 rounded-lg border border-gray-800 mb-4 flex-grow overflow-y-auto max-h-60">
                                            <div className="text-[8px] text-gray-500 font-bold uppercase mb-1">Subject</div>
                                            <div className="text-xs text-indigo-200 font-medium mb-3 border-b border-gray-800 pb-1">{email.subject}</div>
                                            <div className="text-[11px] text-gray-300 whitespace-pre-wrap leading-relaxed">
                                                {email.body?.replace(/^>\s*/gm, '').replace(/"/g, '')}
                                            </div>
                                        </div>
                                        <button 
                                            onClick={() => copyEmailDraft(email)}
                                            className="w-full py-2 bg-gray-800 hover:bg-indigo-600 text-gray-300 hover:text-white rounded-lg text-xs font-bold transition-all border border-gray-700"
                                        >
                                            Copy Draft
                                        </button>
                                    </div>
                                );
                            })}
                        </div>
                    </div>
                )}

                {/* PRODUCT COLLECTION */}
                {recommendedProducts && recommendedProducts.length > 0 && (
                    <div className="bg-gray-900 border border-emerald-500/30 rounded-2xl p-6 shadow-xl">
                        <h4 className="text-sm font-bold text-emerald-400 uppercase mb-4 flex items-center">
                            <span className="text-lg mr-2">📦</span> Curated Product Collection
                        </h4>
                        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
                            {recommendedProducts.map((item, idx) => (
                                <div key={idx} className="bg-gray-950 p-4 rounded-xl border border-gray-800 group hover:border-emerald-500/30 transition-colors">
                                    <div className="text-xs text-gray-300 leading-relaxed group-hover:text-white transition-colors">
                                        {item}
                                    </div>
                                </div>
                            ))}
                        </div>
                    </div>
                )}

                {/* OPERATIONAL UTILITY */}
                <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
                    <div className="bg-gray-900 border border-gray-800 rounded-2xl p-6 shadow-xl">
                        <h4 className="text-[10px] font-bold text-gray-500 uppercase mb-4 tracking-widest">💾 CRM NOTE</h4>
                        <div className="bg-black/50 p-4 rounded-xl border border-gray-700 h-48 overflow-y-auto font-mono text-[10px] text-gray-400 whitespace-pre-wrap relative group">
                            {activeSession.data.toolkit?.crmExportBlock}
                            <button 
                                onClick={() => {navigator.clipboard.writeText(activeSession.data.toolkit?.crmExportBlock || ""); alert("Copied!")}}
                                className="absolute top-2 right-2 opacity-0 group-hover:opacity-100 bg-gray-800 text-white p-1 rounded"
                            >
                                <svg className="w-3 h-3" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M8 5H6a2 2 0 00-2 2v12a2 2 0 002 2h10a2 2 0 002-2v-1M8 5a2 2 0 002 2h2a2 2 0 002-2M8 5a2 2 0 012-2h2a2 2 0 012 2m0 0h2a2 2 0 012 2v3m2 4H10m0 0l3-3m-3 3l3 3" /></svg>
                            </button>
                        </div>
                    </div>
                    <div className="bg-gray-900 border border-gray-800 rounded-2xl p-6 shadow-xl">
                        <h4 className="text-[10px] font-bold text-gray-500 uppercase mb-4 tracking-widest">📝 MEETING CHEAT SHEET</h4>
                        <div className="space-y-4">
                            <div>
                                <span className="text-[8px] font-bold text-sky-500 uppercase block">Ice Breaker</span>
                                <p className="text-xs text-gray-300 leading-tight">"{activeSession.data.toolkit?.meetingCheatSheet?.iceBreaker}"</p>
                            </div>
                            <div>
                                <span className="text-[8px] font-bold text-purple-500 uppercase block">Magic Questions</span>
                                <ul className="text-[10px] text-gray-400 list-disc pl-4 space-y-1">
                                    {activeSession.data.toolkit?.meetingCheatSheet?.discoveryQuestions?.map((q, i) => <li key={i}>{q}</li>)}
                                </ul>
                            </div>
                        </div>
                    </div>
                    <div className="bg-gray-900 border border-gray-800 rounded-2xl p-6 shadow-xl">
                        <h4 className="text-[10px] font-bold text-gray-500 uppercase mb-4 tracking-widest">📢 TEAM UPDATE</h4>
                        <div className="bg-sky-900/10 border border-sky-500/20 p-4 rounded-xl italic text-xs text-sky-200">
                            "{activeSession.data.toolkit?.internalUpdateDraft}"
                        </div>
                        {handover && (
                            <button 
                                onClick={handleCreatePresentation}
                                className="w-full mt-6 py-2 bg-indigo-600 hover:bg-indigo-500 text-white text-xs font-bold rounded-lg transition-all shadow-lg"
                            >
                                Open Presentation Architect →
                            </button>
                        )}
                    </div>
                </div>

                {/* INTERACTIVE WINGMAN */}
                <div className="bg-gradient-to-r from-gray-900 to-slate-900 border border-slate-700 p-6 rounded-2xl shadow-2xl relative overflow-hidden">
                    <div className="absolute top-0 right-0 w-48 h-48 bg-emerald-500/5 rounded-full blur-3xl -mr-16 -mt-16 pointer-events-none"></div>
                    <h3 className="text-lg font-bold text-white mb-4 flex items-center relative z-10">
                        <span className="bg-emerald-500/20 text-emerald-400 p-1.5 rounded-lg mr-3 border border-emerald-500/30">🤖</span>
                        Interactive Wingman (Ad-Hoc Strategy)
                    </h3>
                    
                    {wingmanResponse && (
                        <div className="bg-slate-950/80 border border-slate-700 rounded-xl p-6 mb-4 animate-fade-in shadow-inner relative z-10">
                            <div className="flex justify-between items-center mb-2">
                                <span className="text-[10px] font-bold text-emerald-400 uppercase tracking-wider">AI Strategy Response</span>
                                <button 
                                    onClick={() => {navigator.clipboard.writeText(wingmanResponse || ""); alert("Copied!")}}
                                    className="text-gray-500 hover:text-white text-xs flex items-center gap-1"
                                >
                                    Copy
                                </button>
                            </div>
                            <div className="text-gray-300 text-sm leading-relaxed whitespace-pre-wrap">
                                {renderSmartDetails(wingmanResponse)}
                            </div>
                        </div>
                    )}

                    <div className="relative z-10">
                        <div className="relative">
                            <textarea
                                value={wingmanQuery}
                                onChange={(e) => setWingmanQuery(e.target.value)}
                                onKeyDown={(e) => { if(e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); handleWingmanSubmit(); } }}
                                placeholder="Ask Wingman anything... e.g. 'Write an email for a ghosted client', 'Handle price objection'"
                                className="w-full bg-gray-950 border border-slate-600 rounded-xl p-4 text-white text-sm focus:border-emerald-500 focus:ring-1 focus:ring-emerald-500/50 outline-none resize-none h-20 shadow-lg pr-24"
                                disabled={isWingmanThinking}
                            />
                            <div className="absolute bottom-3 right-3">
                                <button
                                    onClick={handleWingmanSubmit}
                                    disabled={!wingmanQuery.trim() || isWingmanThinking}
                                    className="bg-emerald-600 hover:bg-emerald-500 text-white font-bold text-xs px-4 py-2 rounded-lg transition-all disabled:opacity-50"
                                >
                                    {isWingmanThinking ? 'Thinking...' : 'Ask Wingman'}
                                </button>
                            </div>
                        </div>
                    </div>
                </div>
            </div>
        )}
      </div>
  );
};

export default StrategyBoard;
