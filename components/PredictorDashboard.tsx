

import React, { useState } from 'react';
import { PredictorAnalysis, EmailDraft } from '../types';
import { generatePredictorAnalysis } from '../services/geminiService';
import { generatePredictorPDF } from '../services/pdfService';
import CyberLoading from './CyberLoading';

const TIME_FRAMES = [
    'January', 'February', 'March', 'April', 'May', 'June', 
    'July', 'August', 'September', 'October', 'November', 'December',
    'Full Calendar Year', 'Financial Year (July-June)',
    'Q1 (Jan-Mar)', 'Q2 (Apr-Jun)', 'Q3 (Jul-Sep)', 'Q4 (Oct-Dec)'
];

const PLAN_MODES = [
    "General Research",
    "Win/Loss & Search Intelligence",
    "Follow-Up (3/6/12)",
    "Monthly Top 100 Check-In"
];

const CURRENT_YEAR = new Date().getFullYear();
const YEARS = Array.from({ length: 8 }, (_, i) => (CURRENT_YEAR - 3 + i).toString());

interface DatasetInput {
    id: number;
    label: string;
    period: string;
    year: string;
    value: string;
}

// ... Charts (Preserved) ...
const DonutChart = ({ data }: { data: { label: string, value: number, color: string }[] }) => {
    let cumulativePercent = 0;
    return (
        <div className="relative w-40 h-40 flex items-center justify-center">
            <svg viewBox="0 0 32 32" className="w-full h-full transform -rotate-90">
                {data.map((item, i) => {
                    const dashArray = `${item.value} 100`;
                    const dashOffset = -cumulativePercent;
                    cumulativePercent += item.value;
                    return (
                        <circle key={i} r="16" cx="16" cy="16" fill="transparent" stroke={item.color} strokeWidth="8" strokeDasharray={dashArray} strokeDashoffset={dashOffset} className="transition-all duration-1000 ease-out hover:opacity-80" />
                    );
                })}
            </svg>
            <div className="absolute inset-0 flex items-center justify-center pointer-events-none"><span className="text-xs font-bold text-gray-400">MIX</span></div>
        </div>
    );
};

const BarChart = ({ data, max }: { data: { label: string, value: number, color: string }[], max: number }) => {
    return (
        <div className="w-full space-y-3">
            {data.map((item, i) => (
                <div key={i} className="flex flex-col gap-1">
                    <div className="flex justify-between text-xs text-gray-400 font-bold uppercase"><span>{item.label}</span><span>{item.value}</span></div>
                    <div className="w-full h-2 bg-gray-800 rounded-full overflow-hidden"><div className={`h-full rounded-full transition-all duration-1000 ease-out ${item.color}`} style={{ width: `${Math.min((item.value / max) * 100, 100)}%` }}></div></div>
                </div>
            ))}
        </div>
    );
};

const HeatmapGrid = ({ data }: { data: { category: string, intensity: number }[] }) => {
    return (
        <div className="grid grid-cols-2 gap-2">
            {data.map((item, i) => {
                const intensityColor = item.intensity >= 5 ? 'bg-red-500 shadow-[0_0_10px_rgba(239,68,68,0.5)]' : item.intensity === 4 ? 'bg-orange-500' : item.intensity === 3 ? 'bg-yellow-500' : item.intensity === 2 ? 'bg-blue-500' : 'bg-gray-700';
                return (
                    <div key={i} className="bg-gray-900 border border-gray-800 p-2 rounded-lg flex items-center justify-between">
                        <span className="text-[10px] text-gray-300 font-bold truncate pr-2">{item.category}</span>
                        <div className="flex gap-0.5">{[1,2,3,4,5].map(lvl => (<div key={lvl} className={`w-1.5 h-3 rounded-sm ${lvl <= item.intensity ? intensityColor : 'bg-gray-800'}`}></div>))}</div>
                    </div>
                )
            })}
        </div>
    )
}

const PredictorDashboard: React.FC = () => {
    const [datasets, setDatasets] = useState<DatasetInput[]>([
        { id: 1, label: 'Won Dataset', period: TIME_FRAMES[new Date().getMonth()], year: CURRENT_YEAR.toString(), value: '' }
    ]);
    
    const [planMode, setPlanMode] = useState(PLAN_MODES[0]);
    const [userAdditions, setUserAdditions] = useState('');
    
    const [analysis, setAnalysis] = useState<PredictorAnalysis | null>(null);
    const [isGenerating, setIsGenerating] = useState(false);
    
    const [activeScenario, setActiveScenario] = useState<'A' | 'B' | 'C'>('A');
    const [activeNewsletterIndex, setActiveNewsletterIndex] = useState(0);

    const handleAddDataset = () => {
        const nextId = datasets.length + 1;
        setDatasets([...datasets, { id: nextId, label: `Lost Dataset`, period: TIME_FRAMES[new Date().getMonth()], year: (CURRENT_YEAR - 1).toString(), value: '' }]);
    };

    const handleRemoveDataset = (id: number) => { setDatasets(datasets.filter(ds => ds.id !== id)); };
    const handleDatasetChange = (id: number, field: keyof DatasetInput, newValue: string) => { setDatasets(datasets.map(ds => ds.id === id ? { ...ds, [field]: newValue } : ds)); };

    const handleAnalyze = async () => {
        const validDatasets = datasets.filter(ds => ds.value.trim().length > 0);
        if (validDatasets.length === 0) { alert("Please enter data."); return; }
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

            const serviceInput = validDatasets.map(ds => ({ label: ds.label, timeframe: `${ds.period} ${ds.year}`, data: ds.value }));
            const result = await generatePredictorAnalysis(serviceInput, planMode, userAdditions);
            setAnalysis(result);
            setActiveScenario('A');
            setActiveNewsletterIndex(0);
        } catch (e) { console.error(e); alert("Analysis failed."); } 
        finally { setIsGenerating(false); }
    };

    const handleDownloadPDF = () => { if (analysis) generatePredictorPDF(analysis); };
    const copyEmail = (draft?: { subject: string, body: string }) => {
        if (!draft) return;
        navigator.clipboard.writeText(`Subject: ${draft.subject}\n\n${draft.body}`);
        alert("Template copied!");
    };

    return (
        <div className="w-full max-w-[1400px] mx-auto space-y-8 animate-fade-in-up pb-20">
            {isGenerating && <CyberLoading />}
            
            {/* Header / Input */}
            <div className="bg-gray-900/80 backdrop-blur-xl border border-gray-700 rounded-2xl p-8 shadow-xl">
                <div className="flex flex-col md:flex-row justify-between items-start md:items-center mb-6">
                    <div>
                        <h2 className="text-2xl font-bold text-white flex items-center gap-3">
                            <span className="bg-emerald-500/20 text-emerald-400 p-2 rounded-lg">
                                <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 19v-6a2 2 0 00-2-2H5a2 2 0 00-2 2v6a2 2 0 002 2h2a2 2 0 002-2zm0 0V9a2 2 0 012-2h2a2 2 0 012 2v10m-6 0a2 2 0 002 2h2a2 2 0 002-2m0 0V5a2 2 0 012-2h2a2 2 0 012 2v14a2 2 0 01-2 2h-2a2 2 0 01-2-2z" /></svg>
                            </span>
                            Pre-Suasion Forecast & Strategy
                        </h2>
                    </div>
                    <div className="mt-4 md:mt-0">
                        <button onClick={handleAnalyze} disabled={isGenerating} className="px-8 py-3 bg-gradient-to-r from-emerald-600 to-teal-600 hover:from-emerald-500 hover:to-teal-500 text-white font-bold rounded-xl shadow-lg transition-all disabled:opacity-50 disabled:cursor-not-allowed flex items-center transform hover:-translate-y-0.5">
                            Generate Forecast
                        </button>
                    </div>
                </div>

                <div className="mb-6 grid grid-cols-1 md:grid-cols-2 gap-4">
                    <div>
                        <label className="text-xs font-bold text-emerald-300 uppercase block mb-2">Plan Selector (Mode)</label>
                        <div className="relative">
                            <select value={planMode} onChange={(e) => setPlanMode(e.target.value)} className="w-full bg-gray-950 border border-gray-600 rounded-lg p-3 text-white text-sm focus:border-emerald-500 outline-none appearance-none font-bold">
                                {PLAN_MODES.map(mode => <option key={mode} value={mode}>{mode}</option>)}
                            </select>
                        </div>
                    </div>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6 mb-6">
                    {datasets.map((ds) => (
                        <div key={ds.id} className="bg-gray-950 border border-gray-700 rounded-xl p-4 relative group flex flex-col h-full">
                            <div className="flex justify-between items-start mb-3">
                                <input type="text" value={ds.label} onChange={(e) => handleDatasetChange(ds.id, 'label', e.target.value)} className="bg-transparent text-emerald-400 font-bold text-xs uppercase focus:outline-none border-b border-transparent focus:border-emerald-500 transition-colors w-2/3" placeholder="DATASET NAME" />
                                {datasets.length > 1 && <button onClick={() => handleRemoveDataset(ds.id)} className="text-gray-500 hover:text-red-400 opacity-0 group-hover:opacity-100 transition-opacity p-1">&times;</button>}
                            </div>
                            <div className="grid grid-cols-2 gap-2 mb-3">
                                <select className="bg-gray-900 border border-gray-600 text-white rounded-lg px-2 py-1.5 text-xs focus:border-emerald-500 outline-none" value={ds.period} onChange={(e) => handleDatasetChange(ds.id, 'period', e.target.value)}>
                                    {TIME_FRAMES.map(t => <option key={t} value={t}>{t}</option>)}
                                </select>
                                <select className="bg-gray-900 border border-gray-600 text-white rounded-lg px-2 py-1.5 text-xs focus:border-emerald-500 outline-none" value={ds.year} onChange={(e) => handleDatasetChange(ds.id, 'year', e.target.value)}>
                                    {YEARS.map(y => <option key={y} value={y}>{y}</option>)}
                                </select>
                            </div>
                            <textarea className="w-full bg-transparent text-white text-sm focus:outline-none resize-none flex-grow min-h-[120px] placeholder-gray-500 font-mono border-t border-gray-700 pt-2" placeholder={`Paste CSV/List data for ${ds.label}...`} value={ds.value} onChange={(e) => handleDatasetChange(ds.id, 'value', e.target.value)} />
                        </div>
                    ))}
                    <div className="flex items-center justify-center border-2 border-dashed border-gray-700 rounded-xl p-4 min-h-[160px] hover:border-emerald-500/50 hover:bg-emerald-900/5 transition-all cursor-pointer group" onClick={handleAddDataset}>
                        <div className="text-center">
                            <div className="w-10 h-10 bg-gray-800 rounded-full flex items-center justify-center mx-auto mb-2 text-gray-500 group-hover:text-emerald-400 group-hover:bg-emerald-900/20 transition-colors">
                                <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 4v16m8-8H4" /></svg>
                            </div>
                            <span className="text-xs font-bold text-gray-500 group-hover:text-emerald-400 uppercase">Add Comparison Dataset</span>
                        </div>
                    </div>
                </div>
                
                <div className="bg-gray-900 border border-gray-700 rounded-xl p-4">
                    <label className="text-xs font-bold text-gray-300 uppercase block mb-2">User Additions (Links, Promos, Notes)</label>
                    <textarea className="w-full bg-transparent text-white text-sm focus:outline-none resize-none h-20 placeholder-gray-500" placeholder="Add specific links, promo codes, or personal notes to include in the output..." value={userAdditions} onChange={(e) => setUserAdditions(e.target.value)} />
                </div>
            </div>

            {analysis && (
                <div className="space-y-8 animate-fade-in">
                    <div className="flex justify-between items-center">
                         <h3 className="text-xl font-bold text-white flex items-center">Results: <span className="text-emerald-400 ml-2 uppercase">{planMode}</span></h3>
                         <button onClick={handleDownloadPDF} className="px-4 py-2 bg-gray-800 hover:bg-gray-700 text-white font-bold rounded-xl text-sm flex items-center transition-colors border border-gray-700">Export PDF Report</button>
                    </div>

                    {/* NEW: INDUSTRY AVATARS (Psychographic Intelligence) */}
                    {analysis.industryAvatars && analysis.industryAvatars.length > 0 && (
                        <div className="bg-gray-900 border border-gray-800 rounded-2xl p-6 shadow-xl">
                            <h4 className="text-sm font-bold text-purple-400 uppercase mb-6 flex items-center">
                                <span className="w-2 h-2 bg-purple-500 rounded-full mr-2"></span> 
                                Industry Avatar & Psychographic Intelligence
                            </h4>
                            <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
                                {Array.isArray(analysis.industryAvatars) && analysis.industryAvatars.map((avatar, idx) => (
                                    <div key={idx} className="bg-gray-950 border border-gray-700 rounded-xl p-6 hover:border-purple-500/50 transition-all shadow-lg relative group">
                                        <div className="absolute top-0 right-0 p-16 bg-purple-600/5 rounded-full blur-2xl -mr-8 -mt-8 group-hover:bg-purple-600/10 transition-colors"></div>
                                        
                                        <h3 className="text-lg font-bold text-white mb-1 relative z-10">{avatar.industryName}</h3>
                                        <div className="text-xs text-gray-400 mb-4 font-mono relative z-10">{avatar.buyerProfile.roleArchetype}</div>
                                        
                                        {/* Profile */}
                                        <div className="bg-gray-900 p-3 rounded-lg border border-gray-800 mb-4 relative z-10">
                                            <div className="flex justify-between items-center mb-2">
                                                <span className="text-[10px] font-bold text-gray-500 uppercase">Profile</span>
                                                <span className="text-[10px] font-bold bg-purple-900/30 text-purple-300 px-2 py-0.5 rounded border border-purple-500/20">{avatar.buyerProfile.discProfile}</span>
                                            </div>
                                            <p className="text-xs text-gray-300 leading-tight mb-2">"{avatar.buyerProfile.demographicSkew}"</p>
                                        </div>

                                        {/* Triggers */}
                                        <div className="space-y-3 mb-4 relative z-10">
                                            <div>
                                                <span className="text-[10px] font-bold text-gray-500 uppercase block">Motivation</span>
                                                <p className="text-xs text-green-300">{avatar.psychographics.primaryMotivation}</p>
                                            </div>
                                            <div>
                                                <span className="text-[10px] font-bold text-gray-500 uppercase block">Kill Factor ☠️</span>
                                                <p className="text-xs text-red-300 italic">{avatar.psychographics.killFactor}</p>
                                            </div>
                                        </div>

                                        {/* Cheat Sheet */}
                                        <div className="border-t border-gray-800 pt-3 mb-4 relative z-10">
                                            <span className="text-[10px] font-bold text-gray-500 uppercase block mb-2">Comms Cheat Sheet</span>
                                            <div className="flex flex-wrap gap-1 mb-2">
                                                {avatar.communicationCheatSheet?.buzzwordsToUse?.map((w, i) => (
                                                    <span key={i} className="text-[10px] bg-green-900/20 text-green-400 px-1.5 py-0.5 rounded border border-green-500/20">+{w}</span>
                                                ))}
                                            </div>
                                            <div className="flex flex-wrap gap-1">
                                                {avatar.communicationCheatSheet?.buzzwordsToAvoid?.map((w, i) => (
                                                    <span key={i} className="text-[10px] bg-red-900/20 text-red-400 px-1.5 py-0.5 rounded border border-red-500/20">-{w}</span>
                                                ))}
                                            </div>
                                        </div>

                                        {/* Digital Watering Hole */}
                                        <div className="bg-blue-900/10 border border-blue-500/20 p-3 rounded-lg relative z-10">
                                            <span className="text-[10px] font-bold text-blue-400 uppercase block mb-1">🌐 Digital Watering Hole</span>
                                            <p className="text-xs text-gray-300 mb-1"><span className="text-gray-500 font-bold">LinkedIn:</span> {avatar.digitalWateringHole.linkedInBehavior}</p>
                                            <p className="text-xs text-gray-300"><span className="text-gray-500 font-bold">Post at:</span> {avatar.digitalWateringHole.bestTimeToPost}</p>
                                        </div>
                                    </div>
                                ))}
                            </div>
                        </div>
                    )}

                    {/* NEW: Win/Loss War Room & Deep Dives (Specific to that mode) */}
                    {analysis.winLossHeatmap && (
                        <div className="space-y-8">
                            {/* 1. WAR ROOM */}
                            <div className="bg-gray-900 border border-gray-800 rounded-2xl p-6 shadow-xl overflow-hidden">
                                <h4 className="text-sm font-bold text-emerald-400 uppercase mb-6 flex items-center">
                                    <span className="w-2 h-2 bg-emerald-500 rounded-full mr-2"></span> 
                                    Win/Loss War Room
                                </h4>
                                
                                <div className="overflow-x-auto">
                                    <table className="w-full text-left text-sm border-collapse">
                                        <thead>
                                            <tr className="border-b border-gray-800 text-gray-500 uppercase text-[10px]">
                                                <th className="py-2 px-4">Industry</th>
                                                <th className="py-2 px-4">Won Volume</th>
                                                <th className="py-2 px-4">Lost Volume</th>
                                                <th className="py-2 px-4">Win Rate</th>
                                                <th className="py-2 px-4">Insight</th>
                                            </tr>
                                        </thead>
                                        <tbody>
                                            {Array.isArray(analysis.winLossHeatmap) && analysis.winLossHeatmap.map((item, idx) => (
                                                <tr key={idx} className="border-b border-gray-800/50 hover:bg-gray-800/50 transition-colors">
                                                    <td className="py-3 px-4 font-bold text-white">{item.industry}</td>
                                                    <td className="py-3 px-4 text-emerald-400 font-mono text-xs">{item.wonVol}</td>
                                                    <td className="py-3 px-4 text-red-400 font-mono text-xs">{item.lostVol}</td>
                                                    <td className="py-3 px-4 font-bold text-white">{item.winRate}</td>
                                                    <td className="py-3 px-4 text-gray-400 text-xs italic">{item.insight}</td>
                                                </tr>
                                            ))}
                                        </tbody>
                                    </table>
                                </div>
                                {analysis.lostRevenueBucket && (
                                    <div className="mt-4 pt-4 border-t border-gray-800 flex justify-between items-center text-xs">
                                        <div className="text-red-400 font-bold uppercase tracking-wider">Total Opportunity Lost: {analysis.lostRevenueBucket.total}</div>
                                        <div className="text-gray-500">Primary Driver: <span className="text-gray-300">{analysis.lostRevenueBucket.driver}</span></div>
                                    </div>
                                )}
                            </div>

                            {/* 2. INDUSTRY DEEP DIVE CARDS */}
                            {analysis.industryDeepDives && analysis.industryDeepDives.length > 0 && (
                                <div>
                                    <h4 className="text-sm font-bold text-gray-400 uppercase mb-4 tracking-widest">Industry Deep Dives</h4>
                                    <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                                        {Array.isArray(analysis.industryDeepDives) && analysis.industryDeepDives.map((card, idx) => (
                                            <div key={idx} className="bg-gray-900 border border-gray-700 rounded-xl p-6 shadow-lg hover:border-gray-600 transition-colors">
                                                <div className="flex justify-between items-start mb-4">
                                                    <h3 className="text-lg font-bold text-white">{card.industryName}</h3>
                                                    <span className="text-[10px] bg-blue-900/30 text-blue-300 px-2 py-1 rounded border border-blue-500/30">SEARCH INTEL</span>
                                                </div>
                                                
                                                <div className="mb-4 space-y-2">
                                                    <p className="text-xs font-bold text-gray-500 uppercase">Simulated Search Intent</p>
                                                    {card.searchIntent?.map((intent, i) => (
                                                        <div key={i} className="flex justify-between items-center text-sm border-b border-gray-800 pb-1">
                                                            <div className="text-gray-300 flex items-center gap-2"><span className="text-gray-500">🔍</span> "{intent.keyword}"</div>
                                                            <div className="text-blue-400 font-bold">{intent.volume}</div>
                                                        </div>
                                                    ))}
                                                    <p className="text-xs text-blue-300/80 italic mt-2">"{card.searchInsight}"</p>
                                                </div>

                                                <div className="mb-4">
                                                    <p className="text-xs font-bold text-gray-500 uppercase mb-2">Product Strategy</p>
                                                    <div className="space-y-2">
                                                        {card.products?.map((prod, i) => (
                                                            <div key={i} className="bg-gray-950 p-2 rounded border border-gray-800">
                                                                <span className="text-white font-bold text-xs block">{prod.name}</span>
                                                                <span className="text-gray-400 text-[10px] block">{prod.why}</span>
                                                            </div>
                                                        ))}
                                                    </div>
                                                </div>

                                                <div className="bg-emerald-900/10 border border-emerald-500/20 p-3 rounded-lg">
                                                    <span className="text-[10px] text-emerald-400 font-bold uppercase block mb-1">Win-Back Hook</span>
                                                    <p className="text-xs text-emerald-100">{card.winBackHook}</p>
                                                </div>
                                            </div>
                                        ))}
                                    </div>
                                </div>
                            )}

                            {/* 3. BIG FISH & OUTREACH */}
                            <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
                                {analysis.bigFish && (
                                    <div className="bg-gradient-to-br from-indigo-900/40 to-purple-900/20 border border-indigo-500/30 rounded-2xl p-6 shadow-xl relative overflow-hidden">
                                        <div className="absolute top-0 right-0 p-20 bg-indigo-500/10 rounded-full blur-3xl -mr-10 -mt-10 pointer-events-none"></div>
                                        <h4 className="text-sm font-bold text-indigo-400 uppercase mb-4 flex items-center relative z-10">
                                            <span className="text-lg mr-2">🐋</span> The "Big Fish" Target
                                        </h4>
                                        <div className="relative z-10 space-y-4">
                                            <h3 className="text-2xl font-bold text-white">{analysis.bigFish.target}</h3>
                                            <div className="grid grid-cols-2 gap-4 text-xs">
                                                <div>
                                                    <span className="text-gray-500 uppercase font-bold block">Size</span>
                                                    <span className="text-white">{analysis.bigFish.companyIntelligence.size}</span>
                                                </div>
                                                <div>
                                                    <span className="text-gray-500 uppercase font-bold block">Intel</span>
                                                    <span className="text-white">{analysis.bigFish.companyIntelligence.linkedInInsight}</span>
                                                </div>
                                            </div>
                                            <div className="bg-indigo-950/50 p-3 rounded-xl border border-indigo-500/20">
                                                <span className="text-[10px] text-indigo-300 font-bold uppercase block mb-1">Recovery Action</span>
                                                <p className="text-sm text-gray-200">{analysis.bigFish.recoveryAction}</p>
                                            </div>
                                        </div>
                                    </div>
                                )}

                                {analysis.recoveryStrategies && (
                                    <div className="bg-gray-900 border border-gray-800 rounded-2xl p-6 shadow-xl">
                                        <h4 className="text-sm font-bold text-gray-400 uppercase mb-4">Strategic Outreach Suite</h4>
                                        
                                        <div className="space-y-4">
                                            <div className="bg-gray-950 p-4 rounded-xl border border-gray-800 relative group">
                                                <span className="text-[10px] text-emerald-400 font-bold uppercase block mb-2">Strategy A: The "Fixed It" Campaign</span>
                                                <p className="text-xs text-gray-300 leading-relaxed italic">"{analysis.recoveryStrategies.fixedIt.body}"</p>
                                                <button onClick={() => copyEmail(analysis.recoveryStrategies?.fixedIt)} className="absolute top-2 right-2 opacity-0 group-hover:opacity-100 bg-gray-800 hover:bg-gray-700 text-white text-xs px-2 py-1 rounded transition-all">Copy</button>
                                            </div>
                                            
                                            <div className="bg-gray-950 p-4 rounded-xl border border-gray-800 relative group">
                                                <span className="text-[10px] text-purple-400 font-bold uppercase block mb-2">Strategy B: The Handwritten Touch</span>
                                                <p className="text-xs text-gray-300 leading-relaxed font-serif">"{analysis.recoveryStrategies.handwritten}"</p>
                                                <button onClick={() => {navigator.clipboard.writeText(analysis.recoveryStrategies?.handwritten || ""); alert("Copied!")}} className="absolute top-2 right-2 opacity-0 group-hover:opacity-100 bg-gray-800 hover:bg-gray-700 text-white text-xs px-2 py-1 rounded transition-all">Copy</button>
                                            </div>
                                        </div>
                                    </div>
                                )}
                            </div>
                        </div>
                    )}
                    
                    {/* NEW SECTION: TOP 10 INDUSTRY PULSE */}
                    {analysis.top10IndustryPulse && (
                         <div className="bg-gray-900 border border-gray-800 rounded-2xl p-6 shadow-lg">
                            <h4 className="text-sm font-bold text-sky-400 uppercase mb-6 flex items-center">
                                <span className="w-2 h-2 bg-sky-500 rounded-full mr-2"></span> 
                                Top 10 Industry Pulse (Mandatory Expansion)
                            </h4>
                            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-6">
                                {Array.isArray(analysis.top10IndustryPulse) && analysis.top10IndustryPulse.map((industry, idx) => (
                                    <div key={idx} className="bg-gray-950 border border-gray-800 rounded-xl p-5 hover:border-gray-700 transition-colors group relative overflow-hidden">
                                        <div className="absolute top-0 right-0 p-12 bg-gray-800/20 rounded-full blur-2xl -mr-6 -mt-6 opacity-0 group-hover:opacity-100 transition-opacity"></div>
                                        
                                        <div className="relative z-10 mb-4 flex items-center gap-2">
                                            <span className="text-2xl">{industry.emoji || '🏢'}</span>
                                            <h5 className="font-bold text-white text-sm leading-tight">{industry.industryName}</h5>
                                        </div>

                                        <div className="space-y-4 relative z-10">
                                            {/* Psych */}
                                            <div>
                                                <p className="text-[10px] font-bold text-gray-500 uppercase mb-1">Psychographic Snapshot</p>
                                                <div className="bg-gray-900 p-2 rounded border border-gray-800/50">
                                                    <p className="text-xs text-gray-300 mb-1"><span className="text-gray-500">Buyer:</span> {industry.psychographicSnapshot.buyerPersona}</p>
                                                    <p className="text-xs text-gray-300"><span className="text-gray-500">Driver:</span> {industry.psychographicSnapshot.decisionDriver}</p>
                                                </div>
                                            </div>

                                            {/* Strategy */}
                                            <div>
                                                <p className="text-[10px] font-bold text-gray-500 uppercase mb-1">Seasonal Strategy</p>
                                                <div className="bg-blue-900/10 p-2 rounded border border-blue-500/20">
                                                    <p className="text-xs text-blue-300 font-bold mb-1">{industry.seasonalProductStrategy.productRecommendation}</p>
                                                    <p className="text-[10px] text-gray-400 italic">"{industry.seasonalProductStrategy.theWhyNow}"</p>
                                                </div>
                                            </div>

                                            {/* Targeting */}
                                            <div>
                                                <p className="text-[10px] font-bold text-gray-500 uppercase mb-1">Targeting Intel</p>
                                                <p className="text-xs text-green-400 mb-1 truncate" title={industry.targetingIntelligence.whaleTargets}>🐳 {industry.targetingIntelligence.whaleTargets || "N/A"}</p>
                                                <p className="text-xs text-red-400 truncate" title={industry.targetingIntelligence.ghostTargets}>👻 {industry.targetingIntelligence.ghostTargets || "N/A"}</p>
                                            </div>
                                        </div>
                                    </div>
                                ))}
                            </div>
                        </div>
                    )}

                    {/* NEW SECTION: STRATEGIC OUTREACH SUITE */}
                    {analysis.strategicOutreachSuite && analysis.strategicOutreachSuite.variations && (
                        <div className="bg-gray-900 border border-gray-800 rounded-2xl p-6 shadow-lg">
                            <h4 className="text-sm font-bold text-pink-400 uppercase mb-6 flex items-center">
                                <span className="w-2 h-2 bg-pink-500 rounded-full mr-2"></span> 
                                Strategic Outreach Suite (Mode: {planMode})
                            </h4>
                            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
                                {Array.isArray(analysis.strategicOutreachSuite?.variations) && analysis.strategicOutreachSuite.variations.map((email, idx) => (
                                    <div key={idx} className="bg-gray-950 border border-gray-800 rounded-xl p-5 hover:border-pink-500/30 transition-colors relative group">
                                        <div className="mb-4 pb-3 border-b border-gray-800">
                                            <h5 className="font-bold text-white text-sm mb-1">{email.industry}</h5>
                                            <span className="text-[10px] bg-gray-900 text-gray-400 px-2 py-0.5 rounded border border-gray-800">{email.tone} Tone</span>
                                        </div>
                                        
                                        <div className="space-y-3 mb-10">
                                            {email.hook ? (
                                                <div>
                                                    <span className="text-[10px] font-bold text-gray-500 uppercase block">Hook / Angle</span>
                                                    <p className="text-xs text-pink-300 font-bold">{email.hook}</p>
                                                </div>
                                            ) : (
                                                <div>
                                                    <span className="text-[10px] font-bold text-gray-500 uppercase block">Subject</span>
                                                    <p className="text-xs text-white truncate" title={email.subject}>{email.subject}</p>
                                                </div>
                                            )}
                                            <div>
                                                <span className="text-[10px] font-bold text-gray-500 uppercase block mb-1">Draft</span>
                                                <p className="text-xs text-gray-400 leading-relaxed italic line-clamp-6">{email.draftBody}</p>
                                            </div>
                                        </div>

                                        <button 
                                            onClick={() => {navigator.clipboard.writeText(`Subject: ${email.subject}\n\n${email.draftBody}`); alert("Copied to clipboard!")}}
                                            className="absolute bottom-4 right-4 text-xs bg-pink-600 hover:bg-pink-500 text-white px-3 py-1.5 rounded-lg font-bold transition-all shadow-lg opacity-0 group-hover:opacity-100"
                                        >
                                            Copy Email
                                        </button>
                                    </div>
                                ))}
                            </div>
                        </div>
                    )}

                    {/* EXISTING: External Data Intelligence Block */}
                    {analysis.externalIntelligence && (
                        <div className="bg-gray-900 border border-blue-500/30 rounded-2xl p-6 shadow-lg relative overflow-hidden">
                            <div className="absolute top-0 right-0 p-20 bg-blue-500/5 rounded-full blur-3xl -mr-10 -mt-10"></div>
                            <h4 className="text-sm font-bold text-blue-400 uppercase mb-6 flex items-center relative z-10">
                                <span className="w-2 h-2 bg-blue-500 rounded-full mr-2"></span> 
                                External Data Intelligence (The "Why")
                            </h4>
                            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6 relative z-10">
                                {/* Google Trends */}
                                <div className="bg-gray-950 p-4 rounded-xl border border-gray-800 hover:border-gray-700 transition-colors">
                                    <div className="text-[10px] font-bold text-gray-500 uppercase mb-2 flex items-center">
                                        <span className="text-base mr-1">🔍</span> Google Trends
                                    </div>
                                    <div className="text-xs text-white mb-2 font-medium">"{analysis.externalIntelligence.googleTrends.insight}"</div>
                                    <div className="text-[10px] text-blue-400 font-bold">Action: {analysis.externalIntelligence.googleTrends.action}</div>
                                </div>
                                {/* BOM */}
                                <div className="bg-gray-950 p-4 rounded-xl border border-gray-800 hover:border-gray-700 transition-colors">
                                    <div className="text-[10px] font-bold text-gray-500 uppercase mb-2 flex items-center">
                                        <span className="text-base mr-1">🌦️</span> BOM / Climate
                                    </div>
                                    <div className="text-xs text-white mb-2 font-medium">"{analysis.externalIntelligence.weatherContext.insight}"</div>
                                    <div className="text-[10px] text-yellow-400 font-bold">Pivot: {analysis.externalIntelligence.weatherContext.pivot}</div>
                                </div>
                                {/* Job Market */}
                                <div className="bg-gray-950 p-4 rounded-xl border border-gray-800 hover:border-gray-700 transition-colors">
                                    <div className="text-[10px] font-bold text-gray-500 uppercase mb-2 flex items-center">
                                        <span className="text-base mr-1">👔</span> Job Market
                                    </div>
                                    <div className="text-xs text-white font-medium">"{analysis.externalIntelligence.jobMarket.insight}"</div>
                                </div>
                                {/* Industry Report */}
                                <div className="bg-gray-950 p-4 rounded-xl border border-gray-800 hover:border-gray-700 transition-colors">
                                    <div className="text-[10px] font-bold text-gray-500 uppercase mb-2 flex items-center">
                                        <span className="text-base mr-1">🏭</span> Industry Report
                                    </div>
                                    <div className="text-xs text-white mb-2 font-medium">"{analysis.externalIntelligence.industryReport.insight}"</div>
                                    <div className="text-[10px] text-purple-400 font-bold">Align: {analysis.externalIntelligence.industryReport.alignment}</div>
                                </div>
                            </div>
                        </div>
                    )}

                    {/* INFOGRAPHICS */}
                    <div className="bg-gray-900 border border-gray-800 rounded-2xl p-6 shadow-lg">
                        <h4 className="text-sm font-bold text-sky-400 uppercase mb-6 flex items-center">
                            <span className="w-2 h-2 bg-sky-500 rounded-full mr-2"></span> 
                            Market Infographics
                        </h4>
                        <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
                            {analysis.industrySplit && analysis.industrySplit.length > 0 && (
                                <div className="bg-gray-950 rounded-xl p-5 border border-gray-800 flex flex-col items-center">
                                    <div className="text-xs font-bold text-gray-400 uppercase mb-4 w-full text-center">Industry Portfolio</div>
                                    <div className="flex items-center gap-6">
                                        <DonutChart data={analysis.industrySplit.map((item, i) => ({
                                            label: item.industry,
                                            value: item.percentage,
                                            color: ['#0ea5e9', '#8b5cf6', '#10b981', '#f59e0b', '#ef4444'][i % 5]
                                        }))} />
                                        <div className="space-y-2">
                                            {analysis.industrySplit.map((item, i) => (
                                                <div key={i} className="flex items-center gap-2 text-xs">
                                                    <span className="w-2 h-2 rounded-full" style={{ backgroundColor: ['#0ea5e9', '#8b5cf6', '#10b981', '#f59e0b', '#ef4444'][i % 5] }}></span>
                                                    <span className="text-gray-300">{item.industry}</span>
                                                    <span className="text-white font-bold">{item.percentage}%</span>
                                                </div>
                                            ))}
                                        </div>
                                    </div>
                                    <div className="mt-4 text-[10px] text-gray-500 text-center italic border-t border-gray-800 pt-2 w-full">
                                        "{analysis.industrySplitSummary || 'Dominant sector identified.'}"
                                    </div>
                                </div>
                            )}
                            {analysis.spendPattern && (
                                <div className="bg-gray-950 rounded-xl p-5 border border-gray-800">
                                    <div className="text-xs font-bold text-gray-400 uppercase mb-4 text-center">Spend Velocity</div>
                                    <div className="flex justify-center h-40 items-center">
                                        <BarChart data={Array.isArray(analysis.spendPattern?.velocity) ? analysis.spendPattern.velocity.map(v => ({ label: v.label, value: v.percentage, color: v.label.toUpperCase().includes('RECURRING') ? 'bg-emerald-500' : 'bg-pink-500' })) : []} max={100} />
                                    </div>
                                </div>
                            )}
                            {analysis.spendPattern?.heatmap && (
                                <div className="bg-gray-950 rounded-xl p-5 border border-gray-800">
                                    <div className="text-xs font-bold text-gray-400 uppercase mb-4 text-center">Category Intensity Heatmap</div>
                                    <HeatmapGrid data={analysis.spendPattern.heatmap} />
                                </div>
                            )}
                        </div>
                    </div>
                </div>
            )}
        </div>
    );
};

export default PredictorDashboard;