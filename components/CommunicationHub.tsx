
import React, { useState, useEffect } from 'react';
import { ClientProfile, EmailDraft } from '../types';
import { generateSalesEmail } from '../services/geminiService';
import CyberLoading from './CyberLoading';

interface CommunicationHubProps {
  clientProfile: ClientProfile;
  productName: string;
}

const TONES = ['Professional', 'Friendly', 'Urgent', 'Consultative'];

const CommunicationHub: React.FC<CommunicationHubProps> = ({ clientProfile, productName }) => {
  const [tone, setTone] = useState(() => {
      return localStorage.getItem('lumina_email_tone') || 'Professional';
  });

  const [companyName, setCompanyName] = useState(clientProfile.companyName || '');
  const [contactName, setContactName] = useState(clientProfile.contactName || '');
  const [contactRole, setContactRole] = useState(clientProfile.contactRole || '');
  const [product, setProduct] = useState(productName || '');
  const [occasion, setOccasion] = useState(clientProfile.occasion || '');
  
  // New Fields
  const [contactLinkedIn, setContactLinkedIn] = useState(clientProfile.linkedInUrl || '');
  const [companyLinkedIn, setCompanyLinkedIn] = useState(clientProfile.companyLinkedIn || '');
  const [website, setWebsite] = useState(clientProfile.websiteUrl || '');
  const [industry, setIndustry] = useState(clientProfile.industry || '');
  const [location, setLocation] = useState(clientProfile.clientLocation || '');

  const [emailDraft, setEmailDraft] = useState<EmailDraft | null>(() => {
      const saved = localStorage.getItem('lumina_email_draft');
      return saved ? JSON.parse(saved) : null;
  });

  useEffect(() => { localStorage.setItem('lumina_email_tone', tone); }, [tone]);
  useEffect(() => { localStorage.setItem('lumina_email_draft', JSON.stringify(emailDraft)); }, [emailDraft]);
  
  const [isGenerating, setIsGenerating] = useState(false);

  const handleGenerate = async () => {
    setIsGenerating(true);
    const profile: ClientProfile = {
        ...clientProfile,
        companyName,
        contactName,
        contactRole,
        occasion,
        linkedInUrl: contactLinkedIn,
        companyLinkedIn,
        websiteUrl: website,
        industry,
        clientLocation: location
    };

    try {
        const result = await generateSalesEmail(profile, product || "Promotional Merchandise", tone);
        setEmailDraft(result);
    } catch (e) {
        console.error(e);
    } finally {
        setIsGenerating(false);
    }
  };

  const copyToClipboard = () => {
    if(!emailDraft) return;
    const text = `Subject: ${emailDraft.subject}\n\n${emailDraft.body}`;
    navigator.clipboard.writeText(text);
    alert("Email copied to clipboard!");
  };

  return (
    <div className="w-full max-w-5xl mx-auto bg-gray-900/80 backdrop-blur-xl border border-gray-700 rounded-2xl p-8 shadow-xl animate-fade-in-up">
        {isGenerating && <CyberLoading />}
        
        <div className="flex flex-col md:flex-row justify-between items-start md:items-center mb-8 border-b border-gray-700 pb-6">
            <div>
                <h2 className="text-2xl font-bold text-white mb-1">Outreach Generator</h2>
                <p className="text-gray-400 text-sm">Create the perfect pitch.</p>
            </div>
            <div className="mt-4 md:mt-0 flex gap-2">
                {TONES.map(t => (
                    <button 
                        key={t}
                        onClick={() => setTone(t)}
                        className={`px-3 py-1 rounded-full text-xs font-medium border transition-all
                            ${tone === t ? 'bg-sky-500/20 border-sky-500 text-sky-400' : 'bg-gray-950 border-gray-600 text-gray-400 hover:border-gray-400'}
                        `}
                    >
                        {t}
                    </button>
                ))}
            </div>
        </div>

        {/* Input Form */}
        <div className="bg-gray-950/50 rounded-xl p-6 mb-8 border border-gray-700 space-y-4">
            <h3 className="text-sm font-bold text-white uppercase tracking-wider mb-4 border-b border-gray-800 pb-2">Target Profile</h3>
            
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                <div>
                    <label className="text-[10px] font-bold text-sky-200 uppercase block mb-1">Company</label>
                    <input className="w-full bg-gray-900 border border-gray-600 rounded-lg p-2 text-white text-sm focus:border-sky-500 outline-none" value={companyName} onChange={e => setCompanyName(e.target.value)} />
                </div>
                <div>
                    <label className="text-[10px] font-bold text-sky-200 uppercase block mb-1">Contact Name</label>
                    <input className="w-full bg-gray-900 border border-gray-600 rounded-lg p-2 text-white text-sm focus:border-sky-500 outline-none" value={contactName} onChange={e => setContactName(e.target.value)} />
                </div>
                <div>
                    <label className="text-[10px] font-bold text-sky-200 uppercase block mb-1">Role</label>
                    <input className="w-full bg-gray-900 border border-gray-600 rounded-lg p-2 text-white text-sm focus:border-sky-500 outline-none" value={contactRole} onChange={e => setContactRole(e.target.value)} />
                </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                <div>
                    <label className="text-[10px] font-bold text-sky-200 uppercase block mb-1">Contact LinkedIn</label>
                    <input className="w-full bg-gray-900 border border-gray-600 rounded-lg p-2 text-white text-sm focus:border-sky-500 outline-none" value={contactLinkedIn} onChange={e => setContactLinkedIn(e.target.value)} placeholder="https://linkedin.com/in/..." />
                </div>
                <div>
                    <label className="text-[10px] font-bold text-sky-200 uppercase block mb-1">Company LinkedIn</label>
                    <input className="w-full bg-gray-900 border border-gray-600 rounded-lg p-2 text-white text-sm focus:border-sky-500 outline-none" value={companyLinkedIn} onChange={e => setCompanyLinkedIn(e.target.value)} placeholder="https://linkedin.com/company/..." />
                </div>
                <div>
                    <label className="text-[10px] font-bold text-sky-200 uppercase block mb-1">Website</label>
                    <input className="w-full bg-gray-900 border border-gray-600 rounded-lg p-2 text-white text-sm focus:border-sky-500 outline-none" value={website} onChange={e => setWebsite(e.target.value)} />
                </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div>
                    <label className="text-[10px] font-bold text-sky-200 uppercase block mb-1">Industry</label>
                    <input className="w-full bg-gray-900 border border-gray-600 rounded-lg p-2 text-white text-sm focus:border-sky-500 outline-none" value={industry} onChange={e => setIndustry(e.target.value)} />
                </div>
                <div>
                    <label className="text-[10px] font-bold text-sky-200 uppercase block mb-1">Location</label>
                    <input className="w-full bg-gray-900 border border-gray-600 rounded-lg p-2 text-white text-sm focus:border-sky-500 outline-none" value={location} onChange={e => setLocation(e.target.value)} />
                </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4 pt-2">
                <div>
                    <label className="text-[10px] font-bold text-sky-200 uppercase block mb-1">Product Pitch</label>
                    <input className="w-full bg-gray-900 border border-gray-600 rounded-lg p-2 text-white text-sm focus:border-sky-500 outline-none font-bold" value={product} onChange={e => setProduct(e.target.value)} placeholder="e.g. Eco-Friendly Tote Bags" />
                </div>
                <div>
                    <label className="text-[10px] font-bold text-sky-200 uppercase block mb-1">Context / Occasion</label>
                    <input className="w-full bg-gray-900 border border-gray-600 rounded-lg p-2 text-white text-sm focus:border-sky-500 outline-none" value={occasion} onChange={e => setOccasion(e.target.value)} placeholder="e.g. Upcoming Trade Show" />
                </div>
            </div>
        </div>

        {!emailDraft ? (
            <div className="text-center py-6">
                <button 
                    onClick={handleGenerate}
                    disabled={isGenerating}
                    className="px-8 py-4 bg-gradient-to-r from-purple-600 to-sky-600 hover:from-purple-500 hover:to-sky-500 text-white font-bold rounded-xl shadow-lg transition-all transform hover:-translate-y-1"
                >
                    Generate Email Pitch
                </button>
            </div>
        ) : (
            <div className="space-y-4 animate-fade-in">
                <div className="space-y-2">
                    <label className="text-xs font-bold text-gray-400 uppercase">Subject Line</label>
                    <div className="bg-white text-gray-900 p-3 rounded-lg font-medium border-l-4 border-sky-500 shadow-sm">
                        {emailDraft.subject}
                    </div>
                </div>
                <div className="space-y-2">
                    <label className="text-xs font-bold text-gray-400 uppercase">Email Body</label>
                    <div className="bg-white text-gray-900 p-6 rounded-lg whitespace-pre-line leading-relaxed shadow-inner h-96 overflow-y-auto border border-gray-200">
                        {emailDraft.body}
                    </div>
                </div>
                <div className="flex justify-end gap-3 pt-4">
                    <button 
                        onClick={() => setEmailDraft(null)} 
                        className="px-4 py-2 text-gray-400 hover:text-white transition-colors"
                    >
                        Discard
                    </button>
                    <button 
                        onClick={handleGenerate} 
                        className="px-4 py-2 text-sky-400 hover:text-sky-300 border border-sky-500/30 rounded-lg hover:bg-sky-500/10 transition-colors"
                    >
                        Regenerate
                    </button>
                    <button 
                        onClick={copyToClipboard}
                        className="px-6 py-2 bg-sky-600 hover:bg-sky-500 text-white font-bold rounded-lg flex items-center shadow-lg transition-all"
                    >
                        <svg className="w-4 h-4 mr-2" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M8 5H6a2 2 0 00-2 2v12a2 2 0 002 2h10a2 2 0 002-2v-1M8 5a2 2 0 002 2h2a2 2 0 002-2M8 5a2 2 0 012-2h2a2 2 0 012 2m0 0h2a2 2 0 012 2v3m2 4H10m0 0l3-3m-3 3l3 3" /></svg>
                        Copy to Clipboard
                    </button>
                </div>
            </div>
        )}
    </div>
  );
};

export default CommunicationHub;
