
import React, { useState, useEffect } from 'react';
import { AppStep, ProductDetails, GeneratedResult, VisionBoardData, DashboardTab, ClientProfile, CampaignContext, PresentationRequest, StrategySession, ProjectData } from './types';
import InputForm from './components/InputForm';
import PromptSelection from './components/PromptSelection';
import LoadingScreen from './components/LoadingScreen';
import ResultsDisplay from './components/ResultsDisplay';
import VisionBoardForm from './components/VisionBoardForm';
import DiscoveryDashboard from './components/DiscoveryDashboard';
import CommunicationHub from './components/CommunicationHub';
import StrategyBoard from './components/StrategyBoard';
import QuickVisual from './components/QuickVisual';
import VideoStudio from './components/VideoStudio';
import PresentationArchitect from './components/PresentationArchitect';
import PredictorDashboard from './components/PredictorDashboard';
import UrgencyCalculator from './components/UrgencyCalculator';
import LandingPage from './components/LandingPage';
import { generateCreativePrompts, generateProductImage, generateGroupImage } from './services/geminiService';
import { generateVisionBoardPDF, generateCollectionPDF } from './services/pdfService';
import { DEFAULT_LOGO } from './brandingDefaults';
import { useProject } from './context/ProjectContext';

const App: React.FC = () => {
  // --- CONTEXT INTEGRATION ---
  const { currentProject, setProjectData, saveProject, loadProject, createNewProject, savedProjects, deleteProject } = useProject();

  // Navigation State
  const [currentTab, setCurrentTab] = useState<DashboardTab>(() => {
      return (localStorage.getItem('lumina_current_tab') as DashboardTab) || 'landing';
  });

  // Map Project Data to Client Profile for components that need strict ClientProfile
  const clientProfile: ClientProfile = {
      companyName: currentProject.clientName || '',
      websiteUrl: currentProject.websiteUrl || '',
      companyLinkedIn: currentProject.companyLinkedIn || '',
      inquiryText: currentProject.inquiryContext || '',
      contactName: currentProject.contactName || '',
      contactRole: currentProject.contactRole || '',
      linkedInUrl: currentProject.linkedInUrl || '',
      clientLocation: currentProject.location || '',
      industry: currentProject.industry || '',
      occasion: '',
      inquiredProducts: [],
      shortDescription: currentProject.inquiryContext
  };

  // Helper to update project data from ClientProfile updates
  const setClientProfile = (profile: ClientProfile) => {
      setProjectData({
          clientName: profile.companyName,
          websiteUrl: profile.websiteUrl,
          companyLinkedIn: profile.companyLinkedIn,
          inquiryContext: profile.shortDescription || profile.inquiryText,
          contactName: profile.contactName,
          contactRole: profile.contactRole,
          linkedInUrl: profile.linkedInUrl,
          location: profile.clientLocation,
          industry: profile.industry,
      });
  };

  // Presentation Pre-fill State (Bridge from Strategy -> Presentation)
  const [presentationInitialData, setPresentationInitialData] = useState<Partial<PresentationRequest> | null>(null);
  
  // Quick Visual Pre-fill State (Bridge from Strategy -> Quick Visual)
  const [quickVisualInitialContext, setQuickVisualInitialContext] = useState<{ companyName?: string, contactName?: string, sceneDescription?: string } | null>(null);

  // Visuals Workflow State
  const [visualStep, setVisualStep] = useState<AppStep>('input');
  
  // Multi-Product State
  const [activeProducts, setActiveProducts] = useState<ProductDetails[]>([]);
  const [campaignContext, setCampaignContext] = useState<CampaignContext>({ companyName: '', usageContext: '' });
  const [generatedPromptsMap, setGeneratedPromptsMap] = useState<{ [productId: string]: string[] }>({});
  const [generatedImages, setGeneratedImages] = useState<GeneratedResult[]>([]);
  
  // Strategy Sessions State
  const [strategySessions, setStrategySessions] = useState<StrategySession[]>([]);

  // Single Vision Board Selection
  const [visionBoardTarget, setVisionBoardTarget] = useState<{ url: string, product: ProductDetails } | null>(null);
  
  const [error, setError] = useState<string | null>(null);
  const [isLoading, setIsLoading] = useState(false);

  // --- PERSISTENCE & SYNC ---

  useEffect(() => { localStorage.setItem('lumina_current_tab', currentTab); }, [currentTab]);
  
  // Handlers

  const handleClearAllData = () => {
      if(window.confirm("Are you sure? This will create a new blank project.")) {
          createNewProject();
          window.location.reload();
      }
  };

  // Navigation Bridge: Strategy -> Presentation
  const handleCreatePresentationFromStrategy = (data: Partial<PresentationRequest>) => {
      setPresentationInitialData(data);
      setCurrentTab('presentation');
  };

  // Navigation Bridge: Strategy -> Quick Visuals
  const handleCreateQuickVisualFromStrategy = (data: { companyName?: string, contactName?: string, sceneDescription?: string }) => {
      setQuickVisualInitialContext(data);
      setCurrentTab('quick_visual');
  };

  const handleProductSelectFromDiscovery = (productName: string) => {
    setActiveProducts([{
        id: 'prod_1',
        companyName: clientProfile.companyName,
        productType: productName,
        referenceImageBase64: '',
        referenceImageRaw: '',
        referenceImageMime: ''
    }]);
    setGeneratedPromptsMap({});
    setGeneratedImages([]);
    setVisualStep('input');
    setCurrentTab('visuals');
  };

  const handleInitialSubmit = async (products: ProductDetails[], context: CampaignContext) => {
    setIsLoading(true);
    setError(null);
    setActiveProducts(products);
    setCampaignContext(context);
    
    if(context.clientLogoBase64) {
        try { localStorage.setItem('lumina_logo', context.clientLogoBase64); } catch (e) {}
    }

    try {
      if (context.isGroupShot) {
          // GROUP SHOT PATH
          setVisualStep('image_generating');
          const groupUrl = await generateGroupImage(context.companyName, context.usageContext, products);
          
          setGeneratedImages([{
              id: `group_${Date.now()}`,
              productId: products[0].id, 
              url: groupUrl,
              promptUsed: "Group Composite Generation"
          }]);
          setVisualStep('image_ready');

      } else {
          // INDIVIDUAL SHOTS PATH
          const promptPromises = products.map(async (p) => {
              const prompts = await generateCreativePrompts(
                  context.companyName, 
                  p.productType, 
                  context.usageContext,
                  p.decorationType
                );
              return { id: p.id, prompts };
          });

          const results = await Promise.all(promptPromises);
          
          const newPromptMap: { [key: string]: string[] } = {};
          results.forEach(r => {
              newPromptMap[r.id] = r.prompts;
          });

          setGeneratedPromptsMap(newPromptMap);
          setVisualStep('prompts');
      }
    } catch (err: any) {
      setError(err.message || "Failed to generate visual concepts.");
      setVisualStep('input');
    } finally {
      setIsLoading(false);
    }
  };

  const handleRefreshPrompts = async (productId: string) => {
    const product = activeProducts.find(p => p.id === productId);
    if (!product) return;

    setIsLoading(true);
    try {
      const prompts = await generateCreativePrompts(campaignContext.companyName, product.productType, campaignContext.usageContext, product.decorationType);
      setGeneratedPromptsMap(prev => ({
          ...prev,
          [productId]: prompts
      }));
    } catch (err: any) {
      setError(err.message);
    } finally {
      setIsLoading(false);
    }
  };

  const handleGenerateImages = async (selectedPrompts: { [productId: string]: string }) => {
    setVisualStep('image_generating');
    setGeneratedImages([]); 

    try {
        const imagePromises: Promise<GeneratedResult[]>[] = [];

        for (const [productId, prompt] of Object.entries(selectedPrompts)) {
            const product = activeProducts.find(p => p.id === productId);
            if (!product) continue;

            const p = (async () => {
                const urls = await Promise.all([1, 2].map(() => 
                    generateProductImage(prompt, product.referenceImageRaw, product.referenceImageMime)
                ));
                return urls.map((url, idx) => ({
                    id: `gen_${productId}_${idx}_${Date.now()}`,
                    productId: productId,
                    url: url,
                    promptUsed: prompt
                }));
            })();
            imagePromises.push(p);
        }

        const resultsArrays = await Promise.all(imagePromises);
        const flatResults = resultsArrays.flat();
        
        setGeneratedImages(flatResults);
        setVisualStep('image_ready');

    } catch (err: any) {
        setError(err.message || "Failed to generate images.");
        setVisualStep('prompts');
    }
  };

  const handleRefineImage = async (imageId: string, instruction: string) => {
      const originalImage = generatedImages.find(img => img.id === imageId);
      if(!originalImage) return;

      const product = activeProducts.find(p => p.id === originalImage.productId);
      if(!product) return;

      try {
          const refinedPrompt = `${originalImage.promptUsed}. Refinement: ${instruction}`;
          const newUrl = await generateProductImage(refinedPrompt, product.referenceImageRaw, product.referenceImageMime);
          
          const newResult: GeneratedResult = {
              id: `ref_${Date.now()}`,
              productId: product.id,
              url: newUrl,
              promptUsed: refinedPrompt
          };

          setGeneratedImages(prev => [...prev, newResult]);
      } catch (e: any) {
          alert("Failed to refine: " + e.message);
      }
  };

  const handleDownload = (url: string, id: string) => {
    const link = document.createElement('a');
    link.href = url;
    link.download = `lumina-${id}.png`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  const handleCreateVisionBoard = (imageUrl: string, product: ProductDetails) => {
    setVisionBoardTarget({ url: imageUrl, product });
    setVisualStep('vision_board');
  };

  const handleCreateCollection = (items: { product: ProductDetails, url: string }[]) => {
      const company = campaignContext.companyName || "Client";
      const logo = campaignContext.clientLogoBase64 || localStorage.getItem('lumina_logo') || DEFAULT_LOGO;
      generateCollectionPDF(company, items, logo);
  };

  const handleVisionBoardSubmit = (data: VisionBoardData) => {
    if (visionBoardTarget) {
      generateVisionBoardPDF(data, visionBoardTarget.url);
    }
  };

  const handleBackToResults = () => {
    setVisualStep('image_ready');
    setVisionBoardTarget(null);
  };

  const handleRestartVisuals = () => {
    setVisualStep('input');
    setActiveProducts([]);
    setGeneratedPromptsMap({});
    setGeneratedImages([]);
    setVisionBoardTarget(null);
    setError(null);
  };

  // --- UI Components ---

  const renderVisualsTab = () => (
    <div className="relative z-10 w-full animate-fade-in-up">
        {visualStep === 'input' && (
            <InputForm 
                onSubmit={handleInitialSubmit} 
                isProcessing={isLoading} 
                initialCompany={clientProfile.companyName}
                initialProduct={activeProducts?.[0]?.productType || ''} 
            />
        )}
        
        {visualStep === 'prompts' && (
            <PromptSelection 
                products={activeProducts}
                generatedPromptsMap={generatedPromptsMap}
                onGenerate={handleGenerateImages}
                onRefresh={handleRefreshPrompts}
            />
        )}

        {visualStep === 'image_generating' && <LoadingScreen />}

        {visualStep === 'image_ready' && (
            <ResultsDisplay 
                products={activeProducts}
                images={generatedImages} 
                onDownload={handleDownload}
                onRestart={handleRestartVisuals}
                onCreateVisionBoard={handleCreateVisionBoard}
                onCreateCollection={handleCreateCollection}
                onRefine={handleRefineImage}
            />
        )}

        {visualStep === 'vision_board' && visionBoardTarget && (
            <VisionBoardForm 
                selectedImage={visionBoardTarget.url}
                initialProductData={visionBoardTarget.product}
                initialCompany={campaignContext.companyName}
                onSubmit={handleVisionBoardSubmit}
                onCancel={handleBackToResults}
                onRestart={handleRestartVisuals}
            />
        )}
        
        {visualStep === 'input' && isLoading && (
             <div className="fixed inset-0 bg-gray-950/80 backdrop-blur-sm z-50 flex items-center justify-center">
                <div className="text-center">
                    <div className="inline-block animate-spin rounded-full h-12 w-12 border-4 border-sky-500 border-t-transparent mb-4"></div>
                    <p className="text-white font-medium">Analyzing Campaign Context...</p>
                </div>
             </div>
        )}
    </div>
  );

  // Helper for Sidebar Buttons
  const NavButton = ({ id, label, icon }: { id: DashboardTab, label: string, icon: React.ReactNode }) => (
      <button 
          onClick={() => setCurrentTab(id)}
          className={`w-full flex items-center px-4 py-3 rounded-xl text-sm font-medium transition-all duration-200 group
              ${currentTab === id 
                  ? 'bg-gradient-to-r from-gray-800 to-gray-900 border-l-4 border-sky-500 text-white shadow-lg' 
                  : 'text-gray-300 hover:bg-gray-800/80 hover:text-white'
              }
          `}
      >
          <span className={`mr-3 transition-colors ${currentTab === id ? 'text-sky-400' : 'text-gray-400 group-hover:text-gray-300'}`}>
              {icon}
          </span>
          {label}
      </button>
  );

  return (
    <div className="min-h-screen bg-gray-950 text-gray-100 selection:bg-sky-500/30 selection:text-sky-100 flex flex-col md:flex-row cyber-grid relative">
        
        {/* Sidebar Navigation */}
        <aside className="w-full md:w-72 bg-gray-950 border-r border-gray-800 flex flex-col sticky top-0 md:h-screen z-50 overflow-y-auto custom-scrollbar">
            <div 
                onClick={() => setCurrentTab('landing')}
                className="p-6 border-b border-gray-800 flex items-center space-x-3 cursor-pointer group hover:bg-gray-900 transition-colors flex-shrink-0"
            >
                <div className="w-10 h-10 bg-gradient-to-br from-sky-500 via-purple-600 to-emerald-500 rounded-xl flex items-center justify-center shadow-lg shadow-sky-500/20 group-hover:scale-105 transition-transform">
                    <svg className="w-6 h-6 text-white" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M13 10V3L4 14h7v7l9-11h-7z" /></svg>
                </div>
                <div>
                     <span className="font-bold text-xl tracking-tight text-white block leading-none">Lumina</span>
                     <span className="text-[10px] text-gray-500 uppercase tracking-widest group-hover:text-sky-400 transition-colors">AI Sales Suite</span>
                </div>
            </div>

            {/* Project Management Section */}
            <div className="px-4 py-4 border-b border-gray-800 bg-gray-900/30">
                <div className="flex justify-between items-center mb-2">
                    <span className="text-[10px] font-bold text-gray-500 uppercase tracking-wider">Active Project</span>
                    <div className="flex gap-1">
                        <button onClick={createNewProject} className="text-[10px] text-sky-400 hover:text-white px-2 py-1 rounded bg-sky-900/20 hover:bg-sky-900/40" title="New Project">New</button>
                        <button onClick={saveProject} className="text-[10px] text-green-400 hover:text-white px-2 py-1 rounded bg-green-900/20 hover:bg-green-900/40" title="Save Project">Save</button>
                    </div>
                </div>
                <div className="bg-gray-950 border border-gray-700 rounded-lg p-2 mb-3">
                    <div className="text-xs text-white font-bold truncate">{currentProject.clientName || "Untitled Project"}</div>
                    <div className="text-[10px] text-gray-500 truncate">{currentProject.industry || "No Industry"} • {currentProject.status}</div>
                </div>
                
                {savedProjects.length > 0 && (
                    <div>
                        <span className="text-[10px] font-bold text-gray-600 uppercase mb-2 block">Saved Projects</span>
                        <div className="space-y-1 max-h-32 overflow-y-auto custom-scrollbar">
                            {savedProjects.map(p => (
                                <div key={p.id} className="flex justify-between items-center group">
                                    <button 
                                        onClick={() => loadProject(p)}
                                        className={`text-xs text-left truncate flex-grow px-2 py-1 rounded hover:bg-gray-800 transition-colors ${currentProject.id === p.id ? 'text-sky-400 font-bold' : 'text-gray-400'}`}
                                    >
                                        {p.clientName || "Untitled"}
                                    </button>
                                    <button onClick={() => deleteProject(p.id)} className="text-gray-600 hover:text-red-400 px-1 opacity-0 group-hover:opacity-100 transition-opacity">&times;</button>
                                </div>
                            ))}
                        </div>
                    </div>
                )}
            </div>

            <nav className="flex-grow p-4 space-y-1.5 overflow-y-auto">
                <p className="px-4 py-2 text-[10px] uppercase tracking-widest text-gray-500 font-bold mt-2">Intelligence</p>
                <NavButton id="discovery" label="Discovery & Deep Dive" icon={<svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z" /></svg>} />
                <NavButton id="predictor" label="Market Predictor" icon={<svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 19v-6a2 2 0 00-2-2H5a2 2 0 00-2 2v6a2 2 0 002 2h2a2 2 0 002-2zm0 0V9a2 2 0 012-2h2a2 2 0 012 2v10m-6 0a2 2 0 002 2h2a2 2 0 002-2m0 0V5a2 2 0 012-2h2a2 2 0 012 2v14a2 2 0 01-2 2h-2a2 2 0 01-2-2z" /></svg>} />
                
                <div className="h-4"></div>
                <p className="px-4 py-2 text-[10px] uppercase tracking-widest text-gray-500 font-bold">Creation</p>
                <NavButton id="quick_visual" label="Quick Visuals" icon={<svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 16l4.586-4.586a2 2 0 012.828 0L16 16m-2-2l1.586-1.586a2 2 0 012.828 0L20 14m-6-6h.01M6 20h12a2 2 0 002-2V6a2 2 0 00-2-2H6a2 2 0 00-2 2v12a2 2 0 002 2z" /></svg>} />
                <NavButton id="visuals" label="Visual Studio" icon={<svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 6a2 2 0 012-2h2a2 2 0 012 2v2a2 2 0 01-2 2H6a2 2 0 01-2-2V6zM14 6a2 2 0 012-2h2a2 2 0 012 2v2a2 2 0 01-2 2h-2a2 2 0 01-2-2V6zM4 16a2 2 0 012-2h2a2 2 0 01-2 2H6a2 2 0 01-2-2v-2zM14 16a2 2 0 012-2h2a2 2 0 01-2 2h-2a2 2 0 01-2-2v-2z" /></svg>} />
                <NavButton id="video_studio" label="Video Production" icon={<svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 10l4.553-2.276A1 1 0 0121 8.618v6.764a1 1 0 01-1.447.894L15 14M5 18h8a2 2 0 002-2V8a2 2 0 00-2-2H5a2 2 0 00-2 2v8a2 2 0 002 2z" /></svg>} />
                <NavButton id="presentation" label="Presentation Architect" icon={<svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 20H5a2 2 0 01-2-2V6a2 2 0 012-2h10a2 2 0 012 2v1m2 13a2 2 0 01-2-2V7m2 13a2 2 0 002-2V9a2 2 0 00-2-2h-2m-4-3H9M7 16h6M7 8h6v4H7V8z" /></svg>} />
                
                <div className="h-4"></div>
                <p className="px-4 py-2 text-[10px] uppercase tracking-widest text-gray-500 font-bold">Execution</p>
                <NavButton id="strategy" label="Strategy Advisor" icon={<svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 19v-6a2 2 0 00-2-2H5a2 2 0 00-2 2v6a2 2 0 002 2h2a2 2 0 002-2zm0 0V9a2 2 0 012-2h2a2 2 0 012 2v10m-6 0a2 2 0 002 2h2a2 2 0 002-2m0 0V5a2 2 0 012-2h2a2 2 0 012 2v14a2 2 0 01-2 2h-2a2 2 0 01-2-2z" /></svg>} />
                <NavButton id="communication" label="Email Generator" icon={<svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M3 8l7.89 5.26a2 2 0 002.22 0L21 8M5 19h14a2 2 0 002-2V7a2 2 0 00-2-2H5a2 2 0 00-2 2v10a2 2 0 002 2z" /></svg>} />
                <NavButton id="calculator" label="Urgency Calculator" icon={<svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 8v4l3 3m6-3a9 9 0 11-18 0 9 9 0 0118 0z" /></svg>} />
            </nav>

            <div className="p-6 border-t border-gray-800 bg-gray-950 flex-shrink-0">
                <button 
                    onClick={handleClearAllData}
                    className="w-full flex items-center justify-center px-4 py-3 text-xs font-bold text-red-400 border border-red-900/30 bg-red-900/10 rounded-xl hover:bg-red-900/20 transition-colors"
                >
                    <svg className="w-3 h-3 mr-2" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16" /></svg>
                    Reset & Clear
                </button>
            </div>
        </aside>

        {/* Main Content Area */}
        <main className="flex-grow relative overflow-y-auto h-screen scrollbar-hide">
            
            {/* Background Glows */}
            <div className="fixed top-0 left-0 w-full h-full overflow-hidden pointer-events-none z-0">
                <div className="absolute top-[-20%] right-[-10%] w-[800px] h-[800px] bg-sky-600/10 rounded-full blur-[150px]"></div>
                <div className="absolute bottom-[-20%] left-[-10%] w-[800px] h-[800px] bg-purple-600/10 rounded-full blur-[150px]"></div>
            </div>

            <div className="relative z-10 px-6 py-8 md:px-12 md:py-12 max-w-[1600px] mx-auto min-h-screen flex flex-col">
                
                {/* Header (Only show if not on landing) */}
                {currentTab !== 'landing' && (
                    <div className="mb-10 flex flex-col gap-2 border-b border-gray-800/50 pb-6">
                         <div className="flex items-center gap-3 text-gray-500 text-xs font-mono mb-2 uppercase tracking-widest">
                            <span className="text-sky-500 cursor-pointer hover:underline" onClick={() => setCurrentTab('landing')}>Lumina</span>
                            <span>/</span>
                            <span>{currentTab.replace('_', ' ')}</span>
                         </div>
                         <h1 className="text-4xl font-extrabold text-white capitalize tracking-tight">{currentTab === 'visuals' ? 'Visual Studio' : currentTab === 'quick_visual' ? 'Quick Visuals' : currentTab === 'video_studio' ? 'Video Studio' : currentTab.replace('_', ' ')}</h1>
                         
                         {currentTab === 'discovery' && <p className="text-gray-400 max-w-2xl">Deploy automated web crawlers to build deep client profiles and strategic product kits.</p>}
                         {currentTab === 'quick_visual' && <p className="text-gray-400 max-w-2xl">Generate high-velocity branded mockups and sales hooks for instant quotes.</p>}
                         {currentTab === 'visuals' && <p className="text-gray-400 max-w-2xl">A full-suite photography studio for high-end, photorealistic campaign imagery.</p>}
                         {currentTab === 'video_studio' && <p className="text-gray-400 max-w-2xl">Cinematic video production hub. Transform static products into dynamic high-end commercials.</p>}
                         {currentTab === 'communication' && <p className="text-gray-400 max-w-2xl">Draft hyper-personalized, tone-adjusted outreach emails.</p>}
                         {currentTab === 'presentation' && <p className="text-gray-400 max-w-2xl">Architect structural narratives and internal strategy documents for presentations.</p>}
                         {currentTab === 'strategy' && <p className="text-gray-400 max-w-2xl">Formulate a phased attack plan to convert transactional deals into partnerships.</p>}
                         {currentTab === 'predictor' && <p className="text-gray-400 max-w-2xl">Forecast market demand and analyze industry trends for pre-suasion.</p>}
                         {currentTab === 'calculator' && <p className="text-gray-400 max-w-2xl">Calculate production timelines and create urgency for pending strategies.</p>}
                    </div>
                )}

                {error && (
                    <div className="mb-6 bg-red-500/10 border border-red-500/30 text-red-200 px-6 py-4 rounded-xl flex justify-between items-center backdrop-blur-sm">
                        <span className="flex items-center gap-2"><svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 8v4m0 4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z" /></svg> {error}</span>
                        <button onClick={() => setError(null)} className="hover:bg-red-500/20 p-1 rounded-lg transition-colors">&times;</button>
                    </div>
                )}

                {/* Tab Rendering */}
                <div className={currentTab !== 'landing' ? 'glass-panel rounded-3xl p-1 md:p-2 shadow-2xl' : ''}>
                    {currentTab === 'landing' && (
                        <LandingPage onNavigate={setCurrentTab} />
                    )}

                    {currentTab === 'discovery' && (
                        <DiscoveryDashboard 
                            clientProfile={clientProfile} 
                            setClientProfile={setClientProfile} 
                            onProductSelect={handleProductSelectFromDiscovery}
                        />
                    )}

                    {currentTab === 'quick_visual' && (
                        <QuickVisual 
                            initialContext={quickVisualInitialContext || {
                                companyName: currentProject.clientName,
                                contactName: currentProject.contactName,
                                sceneDescription: currentProject.visualTheme ? `${currentProject.visualTheme} (Auto-Detected from Strategy)` : ''
                            }} 
                        />
                    )}

                    {currentTab === 'visuals' && renderVisualsTab()}
                    
                    {currentTab === 'video_studio' && <VideoStudio />}

                    {currentTab === 'communication' && (
                        <CommunicationHub 
                            clientProfile={clientProfile} 
                            productName={activeProducts?.[0]?.productType || (currentProject.recommendedProducts ? currentProject.recommendedProducts[0] : "")}
                        />
                    )}
                    
                    {currentTab === 'presentation' && (
                        <PresentationArchitect 
                            initialData={presentationInitialData}
                        />
                    )}

                    {currentTab === 'strategy' && (
                        <StrategyBoard 
                            sessions={strategySessions}
                            onUpdateSessions={setStrategySessions}
                            autoFillData={clientProfile}
                            onCreatePresentation={handleCreatePresentationFromStrategy}
                            onCreateQuickVisual={handleCreateQuickVisualFromStrategy}
                        />
                    )}

                    {currentTab === 'predictor' && <PredictorDashboard />}
                    
                    {currentTab === 'calculator' && <UrgencyCalculator sessions={strategySessions} />}
                </div>
            </div>
        </main>
    </div>
  );
};

export default App;
