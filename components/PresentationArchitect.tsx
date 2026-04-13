
import React, { useState, useEffect } from 'react';
import { PresentationRequest, PresentationSlide } from '../types';
import { generatePresentationContent, generateSlideVisual, regenerateSingleVisualPrompt } from '../services/geminiService';
import { generatePresentationPDF } from '../services/pdfService';
import CyberLoading from './CyberLoading';
import DragDropZone from './DragDropZone';

interface PresentationArchitectProps {
    initialData?: Partial<PresentationRequest> | null;
}

interface ProductItem {
    id: string;
    name: string;
    image: string | null;
}

const PresentationArchitect: React.FC<PresentationArchitectProps> = ({ initialData }) => {
  const [formData, setFormData] = useState<PresentationRequest>({
    projectName: '',
    clientName: '',
    targetContact: '',
    projectContext: '',
    externalDataSummary: '',
    productList: '', // Will be constructed from productItems
    mode: 'QUICK_VISUAL',
    strategySummary: '',
    logoBase64: ''
  });

  // Dynamic Product List State (Up to 10 items)
  const [productItems, setProductItems] = useState<ProductItem[]>([
      { id: '1', name: '', image: null }
  ]);

  // New: Image Generation Prompts State
  const [visualPrompts, setVisualPrompts] = useState<{ productName: string, prompt: string }[]>([]);

  // Populate form if initialData is provided
  useEffect(() => {
      if (initialData) {
          setFormData(prev => ({ ...prev, ...initialData }));
          
          // Hydrate from Handover Packet if available
          if (initialData.handoverPacket) {
              const ho = initialData.handoverPacket;
              // Map Product Selection to Product Items
              const items = ho.productSelection.map((p, i) => ({
                  id: String(i),
                  name: p.name,
                  image: null
              }));
              setProductItems(items);
          }
      }
  }, [initialData]);

  const [slides, setSlides] = useState<PresentationSlide[]>([]);
  const [currentSlideIndex, setCurrentSlideIndex] = useState(0);
  const [isGenerating, setIsGenerating] = useState(false);
  
  // Visual Generation States
  const [generatingVisualId, setGeneratingVisualId] = useState<number | null>(null);
  const [refineInputs, setRefineInputs] = useState<{ [key: number]: string }>({});
  
  // Which reference image to use for visual generation (per slide)
  const [selectedRefImages, setSelectedRefImages] = useState<{ [slideIndex: number]: string | null }>({});
  
  // Slide Specific Logo Overrides
  const [slideLogos, setSlideLogos] = useState<{ [slideIndex: number]: string }>({});

  // Extra Visuals State (Output 2 Generation)
  const [extraVisuals, setExtraVisuals] = useState<{ [key: number]: string }>({});
  const [generatingExtraId, setGeneratingExtraId] = useState<number | null>(null);
  const [regeneratingPromptId, setRegeneratingPromptId] = useState<number | null>(null);

  const handleAddProduct = () => {
      if (productItems.length < 10) {
          setProductItems(prev => [...prev, { id: Date.now().toString(), name: '', image: null }]);
      }
  };

  const handleRemoveProduct = (index: number) => {
      if (productItems.length > 1) {
          setProductItems(prev => prev.filter((_, i) => i !== index));
      }
  };

  const updateProductItem = (index: number, field: keyof ProductItem, value: any) => {
      setProductItems(prev => prev.map((item, i) => i === index ? { ...item, [field]: value } : item));
  };

  const handleProductImageUpload = (file: File, index: number) => {
      const reader = new FileReader();
      reader.onloadend = () => {
          updateProductItem(index, 'image', reader.result as string);
      };
      reader.readAsDataURL(file);
  };

  const handleSlideLogoUpload = (file: File, index: number) => {
      const reader = new FileReader();
      reader.onloadend = () => {
          setSlideLogos(prev => ({ ...prev, [index]: reader.result as string }));
      };
      reader.readAsDataURL(file);
  };

  const handleGenerate = async () => {
    // Construct Product List String from Items
    const constructedProductList = productItems
        .filter(p => p.name.trim() !== '')
        .map((p, i) => `${i + 1}. ${p.name} ${p.image ? '(Image Reference Available)' : ''}`)
        .join('\n');

    // Update formData locally for the call
    const requestData = {
        ...formData,
        productList: constructedProductList
    };

    // Validation
    if (!requestData.clientName) {
        alert("Please enter a Client Name.");
        return;
    }
    if (!requestData.projectName) {
        alert("Please enter a Project Name.");
        return;
    }
    if (!requestData.productList && !requestData.externalDataSummary && !requestData.strategySummary && !requestData.handoverPacket) {
        alert("Please provide Strategy Data or a Product List.");
        return;
    }

    setIsGenerating(true);
    setSlides([]);
    setVisualPrompts([]);
    setCurrentSlideIndex(0);
    try {
        const result = await generatePresentationContent(requestData);
        setSlides(result.slides);
        setVisualPrompts(result.imagePrompts);
    } catch (e) {
        console.error(e);
        alert("Failed to generate content.");
    } finally {
        setIsGenerating(false);
    }
  };

  const handleSlideSpecsChange = (index: number, newSpecs: string) => {
      setSlides(prev => prev.map((s, i) => 
          i === index ? { 
              ...s, 
              visualSection: s.visualSection ? { ...s.visualSection, specs: newSpecs } : undefined 
          } : s
      ));
  };

  const handlePromptEdit = (index: number, newPrompt: string) => {
      setVisualPrompts(prev => prev.map((p, i) => i === index ? { ...p, prompt: newPrompt } : p));
  };

  const handleRegeneratePrompt = async (index: number) => {
      const vp = visualPrompts[index];
      if (!vp) return;
      
      setRegeneratingPromptId(index);
      try {
          const context = formData.strategySummary || formData.projectContext || formData.externalDataSummary || "Commercial promotional product setting";
          const newPrompt = await regenerateSingleVisualPrompt(vp.productName, formData.clientName, context);
          if (newPrompt) {
              handlePromptEdit(index, newPrompt);
          }
      } catch (e) {
          alert("Failed to regenerate prompt.");
      } finally {
          setRegeneratingPromptId(null);
      }
  };

  const handleGenerateVisual = async (slideIndex: number, refinement?: string) => {
      const slide = slides[slideIndex];
      if (!slide.visualSection?.specs) return;

      const refImage = selectedRefImages[slideIndex] || undefined;
      // Prioritize slide-specific logo, fall back to global
      const activeLogo = slideLogos[slideIndex] || formData.logoBase64 || undefined;

      setGeneratingVisualId(slideIndex);
      try {
          const imageUrl = await generateSlideVisual(
              slide.visualSection.specs, 
              refImage, 
              activeLogo,
              refinement
          );
          
          if (imageUrl) {
              setSlides(prev => prev.map((s, idx) => 
                  idx === slideIndex ? { ...s, generatedImageUrl: imageUrl } : s
              ));
              // Clear refine input
              setRefineInputs(prev => ({ ...prev, [slideIndex]: '' }));
          }
      } catch (e) {
          alert("Failed to generate visual.");
      } finally {
          setGeneratingVisualId(null);
      }
  };

  const handleGenerateExtraVisual = async (index: number, prompt: string, productName: string) => {
      setGeneratingExtraId(index);
      
      // Try to find a matching product image from inputs to use as reference
      const matchingProduct = productItems.find(p => p.name.toLowerCase().includes(productName.toLowerCase()) || productName.toLowerCase().includes(p.name.toLowerCase()));
      const refImage = matchingProduct?.image || undefined;

      try {
          // Use the prompt directly as specs
          const imageUrl = await generateSlideVisual(
              prompt,
              refImage,
              formData.logoBase64 || undefined
          );
          
          if (imageUrl) {
              setExtraVisuals(prev => ({ ...prev, [index]: imageUrl }));
          }
      } catch (e) {
          alert("Failed to generate image.");
      } finally {
          setGeneratingExtraId(null);
      }
  };

  const handleDownloadImage = (url: string, name: string) => {
      const link = document.createElement('a');
      link.href = url;
      link.download = `${name.replace(/\s/g, '_')}_Visual.png`;
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
  };

  const handleDownloadPDF = () => {
      if (slides.length === 0) return;
      generatePresentationPDF(slides, formData.clientName, formData.projectName, formData.logoBase64);
  };

  const handleLogoUpload = (file: File) => {
      const reader = new FileReader();
      reader.onloadend = () => {
          setFormData(prev => ({ ...prev, logoBase64: reader.result as string }));
      };
      reader.readAsDataURL(file);
  };

  const copySlideToClipboard = (slide: PresentationSlide) => {
      let text = '';
      
      if (slide.type === 'internal' && slide.internalDetails) {
          text = `INTERNAL PROJECT LEARNING & TRACKING\nProject: ${slide.internalDetails.projectName}\nStrategy: ${slide.internalDetails.strategySummary}\nVibe Check: ${slide.internalDetails.vibeCheck}\nMerch Signal: ${slide.internalDetails.merchSignal}\nNext Action: ${slide.internalDetails.nextAction}`;
      } else if (slide.copySection && slide.visualSection) {
          text = `SLIDE TITLE: ${slide.title}\n${slide.subtitle ? `SUBTITLE: ${slide.subtitle}` : ''}\n\nCOPY:\n${slide.copySection.heading}\n${slide.copySection.body}\n\nVISUAL SPECS:\n${slide.visualSection.specs}`;
      }
      
      navigator.clipboard.writeText(text);
      alert("Slide content copied!");
  };

  const nextSlide = () => {
    if (currentSlideIndex < slides.length - 1) setCurrentSlideIndex(prev => prev + 1);
  };

  const prevSlide = () => {
    if (currentSlideIndex > 0) setCurrentSlideIndex(prev => prev - 1);
  };

  const currentSlide = slides[currentSlideIndex];

  return (
    <div className="w-full max-w-7xl mx-auto space-y-8 animate-fade-in-up pb-12">
        {isGenerating && <CyberLoading />}
        
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8">
            
            {/* Input Panel */}
            <div className="lg:col-span-4 bg-gray-900 border border-gray-700 rounded-2xl p-6 shadow-xl h-fit sticky top-6 max-h-[90vh] overflow-y-auto custom-scrollbar">
                <h2 className="text-xl font-bold text-white mb-4 flex items-center">
                    <span className="bg-purple-500/20 text-purple-400 p-2 rounded-lg mr-3">
                        <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 20H5a2 2 0 01-2-2V6a2 2 0 012-2h10a2 2 0 012 2v1m2 13a2 2 0 01-2-2V7m2 13a2 2 0 002-2V9a2 2 0 00-2-2h-2m-4-3H9M7 16h6M7 8h6v4H7V8z" /></svg>
                    </span>
                    Presentation Architect
                </h2>
                
                <div className="space-y-4">
                    {/* Handover Packet Indicator */}
                    {formData.handoverPacket && (
                        <div className="bg-indigo-900/20 border border-indigo-500/30 p-3 rounded-xl">
                            <h4 className="text-indigo-300 font-bold text-xs uppercase mb-1">Handover Packet Active</h4>
                            <p className="text-gray-400 text-[10px] leading-tight">Using structured strategy data for precise slide generation.</p>
                        </div>
                    )}

                    {/* Mode Toggle */}
                    <div className="grid grid-cols-2 gap-2 bg-gray-950 p-1 rounded-xl border border-gray-700">
                        <button 
                            onClick={() => setFormData({...formData, mode: 'QUICK_VISUAL'})}
                            className={`py-2 text-xs font-bold rounded-lg transition-all ${formData.mode === 'QUICK_VISUAL' ? 'bg-sky-600 text-white shadow' : 'text-gray-400 hover:text-white'}`}
                        >
                            Quick Visual
                        </button>
                        <button 
                            onClick={() => setFormData({...formData, mode: 'PROJECT_SLIDER'})}
                            className={`py-2 text-xs font-bold rounded-lg transition-all ${formData.mode === 'PROJECT_SLIDER' ? 'bg-sky-600 text-white shadow' : 'text-gray-400 hover:text-white'}`}
                        >
                            Full Presentation
                        </button>
                    </div>

                    {/* Client Logo Upload */}
                    <div>
                        <label className="text-[10px] font-bold text-gray-300 uppercase mb-2 block">Client Logo (Global)</label>
                        <div className="h-20">
                            <DragDropZone 
                                onFileSelect={handleLogoUpload}
                                imagePreview={formData.logoBase64}
                                label="Upload Global Logo"
                                heightClass="h-full"
                            />
                        </div>
                    </div>

                    <div>
                        <label className="text-[10px] font-bold text-gray-300 uppercase">Project Name</label>
                        <input 
                            type="text" 
                            className="w-full bg-gray-950 border border-gray-600 rounded-lg p-2 text-white focus:border-sky-500 outline-none text-sm"
                            value={formData.projectName}
                            onChange={e => setFormData({...formData, projectName: e.target.value})}
                            placeholder="e.g. TasWater - 2025 Trust Rebuild"
                        />
                    </div>

                    <div className="grid grid-cols-2 gap-2">
                        <div>
                            <label className="text-[10px] font-bold text-gray-300 uppercase">Client Company</label>
                            <input 
                                type="text" 
                                className="w-full bg-gray-950 border border-gray-600 rounded-lg p-2 text-white focus:border-sky-500 outline-none text-sm"
                                value={formData.clientName}
                                onChange={e => setFormData({...formData, clientName: e.target.value})}
                                placeholder="e.g. TasWater"
                            />
                        </div>
                         <div>
                            <label className="text-[10px] font-bold text-gray-300 uppercase">Contact</label>
                            <input 
                                type="text" 
                                className="w-full bg-gray-950 border border-gray-600 rounded-lg p-2 text-white focus:border-sky-500 outline-none text-sm"
                                value={formData.targetContact}
                                onChange={e => setFormData({...formData, targetContact: e.target.value})}
                                placeholder="Name - Role"
                            />
                        </div>
                    </div>
                    
                    <hr className="border-gray-700 my-2" />

                    {/* PRODUCT MANAGER (NEW) */}
                    <div>
                        <div className="flex justify-between items-center mb-2">
                            <label className="text-[10px] font-bold text-gray-300 uppercase">Product List (Max 10)</label>
                            <span className="text-[10px] text-gray-500">{productItems.length}/10</span>
                        </div>
                        
                        <div className="space-y-3 mb-4 max-h-[400px] overflow-y-auto pr-2 custom-scrollbar">
                            {productItems.map((item, idx) => (
                                <div key={item.id} className="flex gap-3 items-center bg-gray-950/50 p-3 rounded-xl border border-gray-800 hover:border-gray-600 transition-colors">
                                    <div className="w-24 h-24 flex-shrink-0">
                                        <DragDropZone 
                                            onFileSelect={(f) => handleProductImageUpload(f, idx)}
                                            imagePreview={item.image}
                                            label={item.image ? "Change" : "+ Image"}
                                            subLabel=""
                                            heightClass="h-full"
                                        />
                                    </div>
                                    <div className="flex-grow flex flex-col justify-center gap-2">
                                        <input 
                                            type="text"
                                            className="w-full bg-transparent text-sm text-white placeholder-gray-500 outline-none border-b border-gray-700 pb-2 focus:border-sky-500 transition-all font-medium"
                                            placeholder="Product Name (e.g. Branded Tote)"
                                            value={item.name}
                                            onChange={(e) => updateProductItem(idx, 'name', e.target.value)}
                                        />
                                    </div>
                                    {productItems.length > 1 && (
                                        <button onClick={() => handleRemoveProduct(idx)} className="self-start text-gray-500 hover:text-red-400 p-1">
                                            &times;
                                        </button>
                                    )}
                                </div>
                            ))}
                        </div>
                        
                        {productItems.length < 10 && (
                            <button onClick={handleAddProduct} className="w-full py-3 border border-gray-700 border-dashed rounded-lg text-xs text-gray-400 hover:text-white hover:border-gray-500 transition-all font-bold">
                                + Add Product Slot
                            </button>
                        )}
                    </div>

                    <div>
                        <label className="text-[10px] font-bold text-gray-300 uppercase flex justify-between mt-4">
                            <span>External Data / Intelligence</span>
                        </label>
                        <textarea 
                            className="w-full bg-gray-950 border border-gray-600 rounded-lg p-2 text-white focus:border-sky-500 outline-none text-sm h-16 resize-none placeholder-gray-500"
                            value={formData.externalDataSummary || ''}
                            onChange={e => setFormData({...formData, externalDataSummary: e.target.value})}
                            placeholder="Paste recent LinkedIn activity, news summary, or mission statement here."
                        />
                    </div>

                    <button 
                        onClick={handleGenerate}
                        disabled={isGenerating}
                        className="w-full py-3 bg-gradient-to-r from-purple-600 to-indigo-600 hover:from-purple-500 hover:to-indigo-500 text-white font-bold rounded-xl shadow-lg transition-all disabled:opacity-50 disabled:cursor-not-allowed"
                    >
                        Generate Presentation Slides
                    </button>
                </div>
            </div>

            {/* Results Panel */}
            <div className="lg:col-span-8 space-y-8">
                {slides.length > 0 && currentSlide ? (
                    <div className={`bg-gray-900 border border-gray-800 rounded-2xl p-1 shadow-2xl overflow-hidden relative min-h-[600px] flex flex-col transition-all duration-500 ${currentSlide.type === 'internal' ? 'ring-2 ring-blue-500' : ''}`}>
                         {/* Navigation Bar */}
                         <div className="bg-gray-950 p-4 flex justify-between items-center border-b border-gray-800">
                             <div className="flex items-center space-x-4">
                                 <span className={`text-sm font-mono font-bold ${currentSlide.type === 'internal' ? 'text-blue-400' : 'text-gray-400'}`}>
                                     {currentSlide.type === 'internal' ? 'INTERNAL ONLY' : `SLIDE ${currentSlideIndex + 1} / ${slides.length}`}
                                 </span>
                                 <div className="h-1 w-24 bg-gray-800 rounded-full overflow-hidden">
                                     <div 
                                        className={`h-full transition-all duration-300 ${currentSlide.type === 'internal' ? 'bg-blue-500' : 'bg-purple-500'}`}
                                        style={{ width: `${((currentSlideIndex + 1) / slides.length) * 100}%` }}
                                     ></div>
                                 </div>
                             </div>
                             <div className="flex gap-2">
                                <button onClick={handleDownloadPDF} className="px-4 py-2 bg-gradient-to-r from-purple-600 to-indigo-600 hover:from-purple-500 hover:to-indigo-500 text-white text-xs font-bold rounded-lg flex items-center shadow-lg transition-all">Download PDF</button>
                                <button onClick={prevSlide} disabled={currentSlideIndex === 0} className="p-2 rounded-lg bg-gray-800 text-white hover:bg-gray-700 disabled:opacity-30 disabled:hover:bg-gray-800 transition-colors"><svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 19l-7-7 7-7" /></svg></button>
                                <button onClick={nextSlide} disabled={currentSlideIndex === slides.length - 1} className="p-2 rounded-lg bg-gray-800 text-white hover:bg-gray-700 disabled:opacity-30 disabled:hover:bg-gray-800 transition-colors"><svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 5l7 7-7 7" /></svg></button>
                             </div>
                         </div>
                         {/* Content Area */}
                         <div className={`flex-grow p-8 flex flex-col ${currentSlide.type === 'internal' ? 'bg-gradient-to-br from-blue-900 to-gray-900' : 'bg-gradient-to-br from-gray-900 to-gray-800'}`}>
                             {/* Logo Preview (NO OPACITY TINT) */}
                             {formData.logoBase64 && (
                                 <div className="absolute top-20 right-8 pointer-events-none z-20">
                                     <img src={formData.logoBase64} alt="Client Logo" className="w-20 h-auto" />
                                 </div>
                             )}

                             <div className="mb-8 border-b border-gray-700 pb-6 relative z-10"><h2 className="text-3xl font-bold text-white mb-2 leading-tight">{currentSlide.title}</h2>{currentSlide.subtitle && (<h3 className="text-lg text-purple-400 font-medium">{currentSlide.subtitle}</h3>)}</div>
                             
                             {currentSlide.type === 'internal' && currentSlide.internalDetails && (
                                 <div className="bg-black/20 p-8 rounded-2xl border border-blue-500/30 space-y-6 flex-grow">
                                     <div className="grid grid-cols-2 gap-6"><div><span className="text-xs font-bold text-blue-400 uppercase block mb-2">Project Name</span><p className="text-white text-lg font-bold">{currentSlide.internalDetails.projectName}</p></div><div><span className="text-xs font-bold text-blue-400 uppercase block mb-2">Vibe Check</span><p className="text-white">{currentSlide.internalDetails.vibeCheck}</p></div></div>
                                     <div><span className="text-xs font-bold text-blue-400 uppercase block mb-2">Strategy Summary</span><p className="text-gray-300 leading-relaxed">{currentSlide.internalDetails.strategySummary}</p></div>
                                     <div><span className="text-xs font-bold text-blue-400 uppercase block mb-2">Merch Signal</span><p className="text-white font-medium">{currentSlide.internalDetails.merchSignal}</p></div>
                                     <div className="bg-blue-900/40 p-4 rounded-xl border border-blue-500/50"><span className="text-xs font-bold text-blue-200 uppercase block mb-2">Next Action</span><p className="text-white font-bold">{currentSlide.internalDetails.nextAction}</p></div>
                                 </div>
                             )}
                             {currentSlide.type === 'customer' && currentSlide.copySection && currentSlide.visualSection && (
                                 <div className="grid grid-cols-1 md:grid-cols-2 gap-8 flex-grow">
                                     <div className="bg-black/30 p-6 rounded-xl border border-gray-700/50"><div className="flex items-center mb-4"><span className="bg-sky-500/20 text-sky-400 text-[10px] font-bold px-2 py-1 rounded uppercase tracking-wider">Client Copy</span></div><h4 className="text-white font-bold text-sm uppercase mb-3 text-sky-200">{currentSlide.copySection.heading}</h4><p className="text-gray-300 text-sm leading-relaxed mb-4 whitespace-pre-wrap">{currentSlide.copySection.body}</p>{currentSlide.copySection.highlight && (<div className="bg-purple-900/20 border-l-4 border-purple-500 p-3"><p className="text-xs text-purple-300 italic"><strong>Note:</strong> {currentSlide.copySection.highlight}</p></div>)}</div>
                                     
                                     {/* VISUAL SECTION */}
                                     <div className="bg-black/30 p-6 rounded-xl border border-gray-700/50 border-dashed relative flex flex-col">
                                         <div className="flex items-center justify-between mb-4">
                                             <span className="bg-pink-500/20 text-pink-400 text-[10px] font-bold px-2 py-1 rounded uppercase tracking-wider">Visual Instructions</span>
                                         </div>
                                         <div className="space-y-4 mb-4">
                                             <div><span className="text-xs font-bold text-gray-500 uppercase block mb-1">Visual Concept</span><p className="text-sm text-gray-300">{currentSlide.visualSection.description}</p></div>
                                             <div>
                                                 <span className="text-xs font-bold text-gray-500 uppercase block mb-1">Technical Specs (Editable)</span>
                                                 {/* EDITABLE SPECS TEXTAREA */}
                                                 <textarea 
                                                    className="w-full bg-black/40 p-2 rounded border border-gray-800 text-sm text-gray-400 font-mono resize-none focus:border-pink-500 outline-none transition-colors h-24"
                                                    value={currentSlide.visualSection.specs}
                                                    onChange={(e) => handleSlideSpecsChange(currentSlideIndex, e.target.value)}
                                                 />
                                             </div>
                                         </div>
                                         
                                         {/* VISUAL CONTROLS */}
                                         <div className="mt-auto">
                                             {!currentSlide.generatedImageUrl && (
                                                 <div className="mb-4 space-y-4">
                                                     {/* Reference Selection */}
                                                     <div>
                                                         <label className="text-[10px] font-bold text-gray-400 uppercase block mb-2">Select Reference Product (Optional):</label>
                                                         <div className="flex gap-2 overflow-x-auto pb-2 scrollbar-hide">
                                                             {productItems.map((item, idx) => (
                                                                 item.image && (
                                                                     <div 
                                                                        key={item.id} 
                                                                        onClick={() => setSelectedRefImages(prev => ({ ...prev, [currentSlideIndex]: prev[currentSlideIndex] === item.image ? null : item.image }))}
                                                                        className={`w-16 h-16 rounded-lg border cursor-pointer flex-shrink-0 relative transition-all ${selectedRefImages[currentSlideIndex] === item.image ? 'border-pink-500 ring-2 ring-pink-500' : 'border-gray-700 opacity-60 hover:opacity-100 hover:border-gray-500'}`}
                                                                     >
                                                                         <img src={item.image} alt={item.name} className="w-full h-full object-cover rounded-md" title={item.name} />
                                                                         {selectedRefImages[currentSlideIndex] === item.image && <div className="absolute top-1 right-1 w-3 h-3 bg-pink-500 rounded-full border border-white"></div>}
                                                                     </div>
                                                                 )
                                                             ))}
                                                         </div>
                                                     </div>

                                                     {/* Logo Override */}
                                                     <div>
                                                         <label className="text-[10px] font-bold text-gray-400 uppercase block mb-2">Specific Slide Logo (Overrides Global):</label>
                                                         <div className="h-16 w-32">
                                                             <DragDropZone 
                                                                onFileSelect={(f) => handleSlideLogoUpload(f, currentSlideIndex)}
                                                                imagePreview={slideLogos[currentSlideIndex]}
                                                                label="Slide Logo"
                                                                subLabel="Paste/Drag"
                                                                heightClass="h-full"
                                                             />
                                                         </div>
                                                     </div>
                                                 </div>
                                             )}

                                             {currentSlide.generatedImageUrl ? (
                                                 <div className="relative group">
                                                     <img src={currentSlide.generatedImageUrl} alt="Slide Visual" className="w-full h-48 object-cover rounded-lg border border-gray-700" />
                                                     <div className="mt-4 bg-gray-900/90 border border-gray-700 p-3 rounded-lg">
                                                         <label className="text-[10px] font-bold text-pink-400 uppercase block mb-2">Fine-tune Visual</label>
                                                         <div className="flex gap-2">
                                                             <input 
                                                                type="text" 
                                                                className="flex-grow bg-black/50 border border-gray-600 rounded p-2 text-xs text-white outline-none focus:border-pink-500" 
                                                                placeholder="e.g. 'Make background darker', 'Add lens flare'..." 
                                                                value={refineInputs[currentSlideIndex] || ''}
                                                                onChange={e => setRefineInputs(prev => ({...prev, [currentSlideIndex]: e.target.value}))}
                                                                onKeyDown={e => e.key === 'Enter' && handleGenerateVisual(currentSlideIndex, refineInputs[currentSlideIndex])}
                                                             />
                                                             <button 
                                                                onClick={() => handleGenerateVisual(currentSlideIndex, refineInputs[currentSlideIndex])}
                                                                className="bg-pink-600 hover:bg-pink-500 text-white px-3 py-1 rounded text-xs font-bold"
                                                             >
                                                                 Update
                                                             </button>
                                                         </div>
                                                         {generatingVisualId === currentSlideIndex && <div className="text-[10px] text-pink-400 mt-2 text-center animate-pulse">Processing Refinement...</div>}
                                                     </div>
                                                 </div>
                                             ) : (
                                                 <div className="mt-2 border-2 border-gray-700 border-dashed rounded-lg h-32 flex flex-col items-center justify-center text-gray-500 text-xs text-center p-4 bg-gray-900/50">
                                                     <p className="mb-3">Ready to create.</p>
                                                     <button 
                                                        onClick={() => handleGenerateVisual(currentSlideIndex)} 
                                                        disabled={generatingVisualId === currentSlideIndex}
                                                        className="px-6 py-2 bg-pink-600 hover:bg-pink-500 text-white rounded-lg font-bold transition-all disabled:opacity-50 shadow-lg hover:shadow-pink-500/20"
                                                     >
                                                         {generatingVisualId === currentSlideIndex ? 'Generating...' : 'Generate AI Visual'}
                                                     </button>
                                                 </div>
                                             )}
                                         </div>
                                     </div>
                                 </div>
                             )}
                         </div>
                         <div className="bg-gray-950 p-4 border-t border-gray-800 flex justify-end"><button onClick={() => copySlideToClipboard(currentSlide)} className="text-xs font-bold text-white bg-gray-800 hover:bg-gray-700 px-4 py-2 rounded-lg transition-colors flex items-center"><svg className="w-4 h-4 mr-2" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M8 5H6a2 2 0 00-2 2v12a2 2 0 002 2h10a2 2 0 002-2v-1M8 5a2 2 0 002 2h2a2 2 0 002-2M8 5a2 2 0 012-2h2a2 2 0 012 2m0 0h2a2 2 0 012 2v3m2 4H10m0 0l3-3m-3 3l3 3" /></svg>Copy Content</button></div>
                    </div>
                ) : (
                    <div className="h-full flex flex-col items-center justify-center border-2 border-dashed border-gray-800 rounded-3xl bg-gray-900/20 p-12 text-center">
                        <div className="w-16 h-16 bg-purple-900/20 rounded-full flex items-center justify-center mb-4 border border-purple-500/20">
                            <svg className="w-8 h-8 text-purple-400" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z" /></svg>
                        </div>
                        <h3 className="text-xl font-bold text-gray-300 mb-2">Visual Presentation Architect</h3>
                        <p className="text-gray-500 max-w-md mx-auto">Generate "Twilio-Style" copy and internal strategy documents. Includes Internal Learning Pages.</p>
                    </div>
                )}

                {/* NEW: Visual Prompts Panel */}
                {visualPrompts.length > 0 && (
                    <div className="bg-gray-900/80 backdrop-blur-xl border border-pink-500/30 rounded-2xl p-6 shadow-xl">
                        <h3 className="text-lg font-bold text-pink-400 uppercase mb-4 flex items-center">
                            <span className="w-2 h-2 bg-pink-500 rounded-full mr-2"></span> Image Generation Prompts (Output 2)
                        </h3>
                        <div className="grid grid-cols-1 gap-4">
                            {visualPrompts.map((vp, idx) => (
                                <div key={idx} className="bg-gray-950 p-4 rounded-xl border border-gray-800 hover:border-pink-500/30 transition-colors group relative flex flex-col">
                                    <div className="flex justify-between items-center mb-2">
                                        <div className="text-xs font-bold text-white">{vp.productName}</div>
                                        <button
                                            onClick={() => handleRegeneratePrompt(idx)}
                                            disabled={regeneratingPromptId === idx}
                                            className="text-pink-400 hover:text-white p-1 rounded-full hover:bg-pink-900/30 transition-colors"
                                            title="Redo Prompt with AI"
                                        >
                                            <svg className={`w-4 h-4 ${regeneratingPromptId === idx ? 'animate-spin' : ''}`} fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 4v5h.582m15.356 2A8.001 8.001 0 004.582 9m0 0H9m11 11v-5h-.581m0 0a8.003 8.003 0 01-15.357-2m15.357 2H15" /></svg>
                                        </button>
                                    </div>
                                    
                                    {/* EDITABLE PROMPT TEXTAREA */}
                                    <textarea 
                                        className="w-full bg-gray-900/50 border border-gray-700 rounded-lg p-2 text-sm text-gray-300 font-mono leading-relaxed mb-4 focus:border-pink-500 outline-none resize-none h-32"
                                        value={vp.prompt}
                                        onChange={(e) => handlePromptEdit(idx, e.target.value)}
                                        disabled={regeneratingPromptId === idx}
                                    />

                                    {/* Action Bar (Always Visible) */}
                                    <div className="flex justify-end gap-2 mb-2">
                                        <button 
                                            onClick={() => {navigator.clipboard.writeText(vp.prompt); alert("Prompt copied!")}}
                                            className="text-xs bg-gray-800 text-gray-300 px-3 py-1.5 rounded hover:bg-gray-700"
                                        >
                                            Copy
                                        </button>
                                        <button 
                                            onClick={() => handleGenerateExtraVisual(idx, vp.prompt, vp.productName)}
                                            disabled={generatingExtraId === idx}
                                            className="text-xs bg-pink-600 hover:bg-pink-500 text-white px-3 py-1.5 rounded font-bold transition-all disabled:opacity-50 flex items-center gap-2"
                                        >
                                            {generatingExtraId === idx ? (
                                                <>
                                                    <svg className="animate-spin h-3 w-3 text-white" xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24"><circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4"></circle><path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"></path></svg>
                                                    Processing...
                                                </>
                                            ) : extraVisuals[idx] ? (
                                                <>
                                                    <svg className="w-3 h-3" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 4v5h.582m15.356 2A8.001 8.001 0 004.582 9m0 0H9m11 11v-5h-.581m0 0a8.003 8.003 0 01-15.357-2m15.357 2H15" /></svg>
                                                    Update Visual
                                                </>
                                            ) : (
                                                'Generate Visual'
                                            )}
                                        </button>
                                    </div>
                                    
                                    {extraVisuals[idx] && (
                                        <div className="mt-2">
                                            <div className="aspect-[4/3] w-full rounded-lg overflow-hidden border border-gray-700 bg-black relative group/img">
                                                <img src={extraVisuals[idx]} alt={vp.productName} className="w-full h-full object-cover" />
                                                <div className="absolute inset-0 bg-black/50 opacity-0 group-hover/img:opacity-100 transition-opacity flex items-center justify-center">
                                                    <button 
                                                        onClick={() => handleDownloadImage(extraVisuals[idx], vp.productName)}
                                                        className="bg-white text-black text-xs font-bold px-4 py-2 rounded-full hover:bg-gray-200"
                                                    >
                                                        Download 4:3 Image
                                                    </button>
                                                </div>
                                            </div>
                                        </div>
                                    )}
                                </div>
                            ))}
                        </div>
                    </div>
                )}
            </div>
        </div>
    </div>
  );
};

export default PresentationArchitect;
