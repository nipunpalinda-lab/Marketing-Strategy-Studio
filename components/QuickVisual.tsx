

import React, { useState, useEffect } from 'react';
import { ProductDetails, QuickVisualStrategy } from '../types';
import DragDropZone from './DragDropZone';
import { generateGroupImage, generateQuickSingleImage, generateQuickVisualStrategy } from '../services/geminiService';
// @ts-ignore
import gifshot from 'gifshot';
import CyberLoading from './CyberLoading';

interface QuickVisualProps {
    initialContext?: {
        companyName?: string;
        contactName?: string;
        sceneDescription?: string;
    } | null;
}

const QuickVisual: React.FC<QuickVisualProps> = ({ initialContext }) => {
  // --- STATE WITH PERSISTENCE ---

  const [logo, setLogo] = useState<string | null>(() => {
      try { return localStorage.getItem('lumina_qv_logo'); } catch(e) { return null; }
  });

  const [products, setProducts] = useState<Partial<ProductDetails>[]>(() => {
      const saved = localStorage.getItem('lumina_qv_products');
      try {
          const parsed = saved ? JSON.parse(saved) : [];
          return Array.isArray(parsed) ? parsed : [];
      } catch (e) { return []; }
  });
  
  const [combineItems, setCombineItems] = useState(() => {
      return localStorage.getItem('lumina_qv_combine') === 'true';
  });
  
  const [context, setContext] = useState(() => {
      return localStorage.getItem('lumina_qv_context') || '';
  });
  
  const [contactName, setContactName] = useState(() => {
      return localStorage.getItem('lumina_qv_contact') || '';
  });
  const [companyName, setCompanyName] = useState(() => {
      return localStorage.getItem('lumina_qv_company') || '';
  });

  // Handle Initial Context Pre-fill
  useEffect(() => {
      if (initialContext) {
          if (initialContext.companyName) setCompanyName(initialContext.companyName);
          if (initialContext.contactName) setContactName(initialContext.contactName);
          if (initialContext.sceneDescription) setContext(initialContext.sceneDescription);
      }
  }, [initialContext]);

  const [groupResult, setGroupResult] = useState<string | null>(() => {
      return localStorage.getItem('lumina_qv_group_result');
  });

  const [individualResults, setIndividualResults] = useState<{ id: string; url: string; name: string }[]>(() => {
      const saved = localStorage.getItem('lumina_qv_individual_results');
      try {
          const parsed = saved ? JSON.parse(saved) : [];
          return Array.isArray(parsed) ? parsed : [];
      } catch (e) { return []; }
  });

  // Creative Strategy State
  const [creativeStrategy, setCreativeStrategy] = useState<QuickVisualStrategy | null>(() => {
      const saved = localStorage.getItem('lumina_qv_strategy');
      try { return saved ? JSON.parse(saved) : null; } catch(e) { return null; }
  });

  const [generatedGifUrl, setGeneratedGifUrl] = useState<string | null>(null);
  const [isGeneratingGif, setIsGeneratingGif] = useState(false);

  // --- PERSISTENCE EFFECTS ---

  useEffect(() => {
      if(logo) try { localStorage.setItem('lumina_qv_logo', logo); } catch(e){}
      else localStorage.removeItem('lumina_qv_logo');
  }, [logo]);

  useEffect(() => {
      try { localStorage.setItem('lumina_qv_products', JSON.stringify(products)); } catch(e){}
  }, [products]);

  useEffect(() => { localStorage.setItem('lumina_qv_combine', String(combineItems)); }, [combineItems]);
  useEffect(() => { localStorage.setItem('lumina_qv_context', context); }, [context]);
  useEffect(() => { localStorage.setItem('lumina_qv_contact', contactName); }, [contactName]);
  useEffect(() => { localStorage.setItem('lumina_qv_company', companyName); }, [companyName]);
  
  useEffect(() => {
      if(groupResult) try { localStorage.setItem('lumina_qv_group_result', groupResult); } catch(e){}
      else localStorage.removeItem('lumina_qv_group_result');
  }, [groupResult]);

  useEffect(() => {
      try { localStorage.setItem('lumina_qv_individual_results', JSON.stringify(individualResults)); } catch(e){}
  }, [individualResults]);

  useEffect(() => {
      try { localStorage.setItem('lumina_qv_strategy', JSON.stringify(creativeStrategy)); } catch(e){}
  }, [creativeStrategy]);


  const [isProcessing, setIsProcessing] = useState(false);
  const [refineInputs, setRefineInputs] = useState<{ [key: string]: string }>({});
  const [isRefining, setIsRefining] = useState<{ [key: string]: boolean }>({});

  const addProductSlot = () => {
    if (products.length >= 4) return;
    setProducts([...products, { id: `quick_${Date.now()}`, productType: '' }]);
  };

  const handleProductImage = (file: File, index: number) => {
    const reader = new FileReader();
    reader.onloadend = () => {
        const res = reader.result as string;
        if (!res) return;
        
        const newProds = [...products];
        newProds[index] = {
            ...newProds[index],
            referenceImageBase64: res,
            referenceImageRaw: res.split(',')[1],
            referenceImageMime: res.split(';')[0]?.split(':')[1]
        };
        setProducts(newProds);
    };
    reader.readAsDataURL(file);
  };

  const handleLogoUpload = (file: File) => {
      const reader = new FileReader();
      reader.onloadend = () => setLogo(reader.result as string);
      reader.readAsDataURL(file);
  };

  const handleGenerate = async () => {
      // 1. Data Hydration: Fix legacy data that might be missing raw/mime fields
      const hydratedProducts = products.map(p => {
          if (p.referenceImageBase64 && (!p.referenceImageRaw || !p.referenceImageMime)) {
              try {
                  return {
                      ...p,
                      referenceImageRaw: p.referenceImageBase64.split(',')[1],
                      referenceImageMime: p.referenceImageBase64.split(';')[0].split(':')[1]
                  };
              } catch (e) {
                  console.warn("Could not hydrate product image", p);
                  return p;
              }
          }
          return p;
      });

      // 2. Validation
      const validProducts = hydratedProducts.filter(p => p.referenceImageBase64 && p.productType && p.referenceImageRaw) as ProductDetails[];
      
      if(validProducts.length === 0) {
          alert("Action Required: Please ensure every product has both an IMAGE and a NAME.");
          return;
      }
      
      // Update state with hydrated items to prevent future issues
      setProducts(hydratedProducts);
      
      setIsProcessing(true);
      setGroupResult(null);
      setIndividualResults([]);
      setCreativeStrategy(null);
      setGeneratedGifUrl(null);

      try {
          // Parallel execution: Image Generation + Creative Strategy Generation
          const imagePromise = (async () => {
              if (combineItems) {
                  return await generateGroupImage(
                      companyName || "Client Brand", 
                      context || "Professional studio", 
                      validProducts,
                      logo || undefined
                  );
              } else {
                  const promises = validProducts.map(async (p) => {
                      // Pass safe defaults
                      const url = await generateQuickSingleImage(p, logo || null, context || "Clean studio");
                      return { id: p.id, url, name: p.productType };
                  });
                  return await Promise.all(promises);
              }
          })();

          const strategyPromise = generateQuickVisualStrategy(
              companyName || "The Client",
              contactName || "Contact",
              context || "Promotional Inquiry",
              validProducts.map(p => p.productType)
          );

          const [imgResult, stratResult] = await Promise.all([imagePromise, strategyPromise]);

          if (combineItems && typeof imgResult === 'string') {
              setGroupResult(imgResult);
          } else if (Array.isArray(imgResult)) {
              setIndividualResults(imgResult);
          }

          if (stratResult) {
              setCreativeStrategy(stratResult);
          }

      } catch (e: any) {
          console.error(e);
          alert(`Generation Failed: ${e.message || "Unknown error"}. Please check your API Key and inputs.`);
      } finally {
          setIsProcessing(false);
      }
  };

  // --- GIF GENERATION LOGIC ---
  // (Logic preserved from previous artifacts)
  const drawFrame = (ctx: CanvasRenderingContext2D, img: HTMLImageElement, logoImg: HTMLImageElement | null, text: string, width: number, height: number, isZoomed: boolean, showLogo: boolean) => {
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(0, 0, width, height);
      const scale = Math.min(width / img.width, height / img.height) * (isZoomed ? 1.4 : 0.85); 
      const x = (width / 2) - (img.width / 2) * scale;
      const y = (height / 2) - (img.height / 2) * scale;
      ctx.drawImage(img, x, y, img.width * scale, img.height * scale);
      if (showLogo && logoImg) {
          const logoScale = Math.min(width * 0.25 / logoImg.width, height * 0.15 / logoImg.height);
          const lx = width - (logoImg.width * logoScale) - 20;
          const ly = height - (logoImg.height * logoScale) - 20;
          ctx.drawImage(logoImg, lx, ly, logoImg.width * logoScale, logoImg.height * logoScale);
      }
      if (text) {
          ctx.save();
          ctx.font = '900 60px Inter, sans-serif';
          ctx.textAlign = 'center';
          ctx.textBaseline = 'middle';
          ctx.lineWidth = 4;
          ctx.lineJoin = 'round';
          const words = text.split(' ');
          let lines = [];
          if (words.length > 2) lines = [words.slice(0, Math.ceil(words.length/2)).join(' '), words.slice(Math.ceil(words.length/2)).join(' ')];
          else lines = [text];
          const startY = height - (lines.length * 70) + 20; 
          lines.forEach((line, i) => {
              const ty = startY + (i * 70);
              ctx.strokeStyle = '#000000';
              ctx.strokeText(line.toUpperCase(), width / 2, ty);
              ctx.fillStyle = '#ffffff';
              ctx.fillText(line.toUpperCase(), width / 2, ty);
          });
          ctx.restore();
      }
  };

  const handleGenerateGif = async () => {
      if (!creativeStrategy || !creativeStrategy.gifBlueprint) return;
      const sourceImageUrl = groupResult || individualResults[0]?.url || products[0]?.referenceImageBase64;
      if (!sourceImageUrl) { alert("No source image available for GIF."); return; }
      setIsGeneratingGif(true);
      try {
          const productImg = new Image(); productImg.src = sourceImageUrl; await new Promise(r => productImg.onload = r);
          let logoImg: HTMLImageElement | null = null;
          if (logo) { logoImg = new Image(); logoImg.src = logo; await new Promise(r => logoImg.onload = r); }
          const width = 600; const height = 600; const canvas = document.createElement('canvas'); canvas.width = width; canvas.height = height; const ctx = canvas.getContext('2d');
          if (!ctx) throw new Error("Canvas context failed");
          const frames: string[] = [];
          const texts = [creativeStrategy.gifBlueprint.frame1.textOverlay, creativeStrategy.gifBlueprint.frame2.textOverlay, creativeStrategy.gifBlueprint.frame3.textOverlay];
          drawFrame(ctx, productImg, logoImg, texts[0], width, height, false, false); frames.push(canvas.toDataURL('image/png'));
          drawFrame(ctx, productImg, logoImg, texts[1], width, height, true, false); frames.push(canvas.toDataURL('image/png'));
          drawFrame(ctx, productImg, logoImg, texts[2], width, height, false, true); frames.push(canvas.toDataURL('image/png'));
          gifshot.createGIF({ images: frames, interval: 1.5, gifWidth: 600, gifHeight: 600, numWorkers: 2 }, (obj: any) => {
              if (!obj.error) setGeneratedGifUrl(obj.image);
              else { console.error(obj.errorMsg); alert("GIF encoding failed."); }
              setIsGeneratingGif(false);
          });
      } catch (e) { console.error(e); alert("Failed to generate GIF frames."); setIsGeneratingGif(false); }
  };

  const handleDownloadGif = () => {
      if (generatedGifUrl) {
          const link = document.createElement('a'); link.href = generatedGifUrl; link.download = `lumina_pitch.gif`; document.body.appendChild(link); link.click(); document.body.removeChild(link);
      }
  }

  const handleRefine = async (type: 'group' | 'individual', id: string) => {
      const instruction = refineInputs[id]; if (!instruction) return;
      const validProducts = products.filter(p => p.referenceImageBase64 && p.productType) as ProductDetails[];
      if(validProducts.length === 0) return;
      setIsRefining(prev => ({...prev, [id]: true}));
      const refinedContext = `${context}. Adjustment: ${instruction}`;
      try {
          if (type === 'group') {
              const url = await generateGroupImage(companyName || "Client Brand", refinedContext, validProducts, logo || undefined);
              setGroupResult(url);
          } else {
               const product = validProducts.find(p => p.id === id);
               if (product) {
                   const url = await generateQuickSingleImage(product, logo || null, refinedContext);
                   setIndividualResults(prev => prev.map(r => r.id === id ? { ...r, url } : r));
               }
          }
          setRefineInputs(prev => ({...prev, [id]: ''}));
      } catch (e) { console.error(e); alert("Failed to refine image."); } finally { setIsRefining(prev => ({...prev, [id]: false})); }
  };

  const handleDownload = (url: string, suffix: string) => {
      const link = document.createElement('a'); link.href = url; link.download = `quick-mockup-${suffix}.png`; document.body.appendChild(link); link.click(); document.body.removeChild(link);
  };

  return (
    <div className="w-full max-w-7xl mx-auto space-y-8 animate-fade-in-up pb-12">
        {isProcessing && <CyberLoading />}
        
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 h-full">
            
            {/* LEFT: Configuration - UPDATED BG OPACITY */}
            <div className="lg:col-span-5 bg-gray-900/80 backdrop-blur-xl border border-gray-700 rounded-2xl p-6 shadow-xl h-fit">
                <div className="flex justify-between items-center mb-6">
                    <div>
                        <h2 className="text-2xl font-bold text-white">Quick Visuals</h2>
                        <p className="text-gray-400 text-xs mt-1">Fast branded mockups + creative pitch.</p>
                    </div>
                    <button onClick={() => { 
                        if(window.confirm("Clear quick visual data?")) {
                            setProducts([]); setGroupResult(null); setIndividualResults([]); setLogo(null); setContext(''); setCreativeStrategy(null); setGeneratedGifUrl(null);
                        }
                    }} className="text-xs text-gray-400 hover:text-white border border-gray-600 px-3 py-1 rounded-lg">Reset</button>
                </div>
                
                {/* Handover Indicator (New) */}
                {initialContext && (
                    <div className="mb-4 bg-pink-900/20 border border-pink-500/30 p-3 rounded-xl flex items-start gap-2">
                        <span className="text-lg">✨</span>
                        <div>
                            <h4 className="text-pink-300 font-bold text-xs uppercase mb-1">Visual Handover Active</h4>
                            <p className="text-gray-400 text-[10px] leading-tight">Using strategy-derived scene context.</p>
                        </div>
                    </div>
                )}

                <div className="space-y-6">
                     {/* Client Info (New) */}
                     <div className="grid grid-cols-2 gap-4">
                        <div>
                            <label className="text-xs font-bold text-sky-200 uppercase mb-2 block">Company Name</label>
                            <input 
                                type="text"
                                value={companyName}
                                onChange={(e) => setCompanyName(e.target.value)}
                                className="w-full bg-gray-950/80 border border-gray-600 rounded-lg p-3 text-white focus:border-sky-500 outline-none text-sm"
                                placeholder="Client Company"
                            />
                        </div>
                        <div>
                            <label className="text-xs font-bold text-sky-200 uppercase mb-2 block">Contact Name</label>
                            <input 
                                type="text"
                                value={contactName}
                                onChange={(e) => setContactName(e.target.value)}
                                className="w-full bg-gray-950/80 border border-gray-600 rounded-lg p-3 text-white focus:border-sky-500 outline-none text-sm"
                                placeholder="Who is this for?"
                            />
                        </div>
                     </div>

                    {/* Logo Section */}
                    <div>
                        <label className="text-xs font-bold text-sky-200 uppercase mb-2 block">1. Client Logo</label>
                        <DragDropZone 
                            onFileSelect={handleLogoUpload} 
                            imagePreview={logo} 
                            label="Upload Logo"
                            heightClass="h-28"
                        />
                    </div>
                    
                    <div>
                        <label className="text-xs font-bold text-sky-200 uppercase mb-2 block">2. Scene / Inquiry Context</label>
                        <textarea 
                            className="w-full bg-gray-950/80 border border-gray-600 rounded-lg p-3 text-white focus:border-sky-500 outline-none placeholder-gray-500 resize-none h-24 text-sm"
                            placeholder="Describe the context for the visual AND the pitch.&#10;e.g. '500 tote bags for a Tech Conference', 'People chatting at a booth'"
                            value={context}
                            onChange={(e) => setContext(e.target.value)}
                        />
                    </div>

                    <hr className="border-gray-700" />

                    {/* Products Section */}
                    <div>
                        <div className="flex justify-between items-center mb-4">
                             <label className="text-xs font-bold text-sky-200 uppercase block">3. Products (Max 4)</label>
                             <button onClick={addProductSlot} className="text-sky-400 text-xs font-bold hover:text-sky-300 bg-sky-900/20 px-2 py-1 rounded border border-sky-500/30">+ Add Item</button>
                        </div>
                        
                        <div className="space-y-3">
                            {products.length === 0 && (
                                <div className="text-center py-6 border-2 border-dashed border-gray-700 rounded-xl text-gray-500">
                                    No products added. Click "+ Add Item".
                                </div>
                            )}
                            
                            {products.map((prod, idx) => (
                                <div key={idx} className="bg-gray-950/80 p-3 rounded-xl border border-gray-700 relative flex gap-3 items-center">
                                    <button onClick={() => {const n = [...products]; n.splice(idx,1); setProducts(n);}} className="absolute top-2 right-2 text-gray-500 hover:text-red-400">&times;</button>
                                    
                                    <div className="w-16 h-16 flex-shrink-0">
                                        <DragDropZone 
                                            onFileSelect={(f) => handleProductImage(f, idx)} 
                                            imagePreview={prod.referenceImageBase64} 
                                            label="Img"
                                            subLabel=""
                                            heightClass="h-full"
                                        />
                                    </div>
                                    <div className="flex-grow">
                                        <input 
                                            type="text" 
                                            placeholder="Product Name" 
                                            className="w-full bg-transparent border-b border-gray-600 text-white pb-1 focus:border-sky-500 outline-none text-sm font-bold"
                                            value={prod.productType}
                                            onChange={e => {
                                                const n = [...products]; 
                                                n[idx].productType = e.target.value; 
                                                setProducts(n);
                                            }}
                                        />
                                        <div className="text-[10px] text-gray-400 mt-1">Upload image to brand</div>
                                    </div>
                                </div>
                            ))}
                        </div>
                    </div>
                    
                    <div className="bg-gray-950/80 p-4 rounded-xl border border-gray-700 flex items-center justify-between">
                        <div>
                            <span className="text-sm font-bold text-white block">Combine Items?</span>
                            <span className="text-xs text-gray-400 block">All products in one image</span>
                        </div>
                        <label className="relative inline-flex items-center cursor-pointer">
                            <input type="checkbox" checked={combineItems} onChange={e => setCombineItems(e.target.checked)} className="sr-only peer" />
                            <div className="w-11 h-6 bg-gray-700 peer-focus:outline-none rounded-full peer peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:border-gray-300 after:border after:rounded-full after:h-5 after:w-5 after:transition-all peer-checked:bg-sky-600"></div>
                        </label>
                    </div>

                    <button 
                        onClick={handleGenerate}
                        disabled={isProcessing || products.length === 0}
                        className="w-full py-4 bg-gradient-to-r from-sky-600 to-blue-600 hover:from-sky-500 hover:to-blue-500 text-white font-bold rounded-xl shadow-lg transition-all disabled:opacity-50 disabled:cursor-not-allowed"
                    >
                        Generate Pitch Kit
                    </button>
                </div>
            </div>

            {/* RIGHT: Result */}
            <div className="lg:col-span-7 space-y-8">
                {/* 1. VISUALS CONTAINER */}
                <div className="bg-gray-900/80 backdrop-blur-xl border border-gray-700 rounded-2xl p-6 min-h-[300px]">
                    {!groupResult && individualResults.length === 0 ? (
                        <div className="h-full flex flex-col items-center justify-center text-center opacity-40 py-20">
                            <div className="w-24 h-24 bg-gray-800 rounded-full mx-auto mb-4 flex items-center justify-center">
                                <svg className="w-10 h-10 text-gray-500" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 16l4.586-4.586a2 2 0 012.828 0L16 16m-2-2l1.586-1.586a2 2 0 012.828 0L20 14m-6-6h.01M6 20h12a2 2 0 002-2V6a2 2 0 00-2-2H6a2 2 0 00-2 2v12a2 2 0 002 2z" /></svg>
                            </div>
                            <p className="text-lg font-bold text-gray-400">Waiting for Inputs</p>
                            <p className="text-sm text-gray-500 max-w-sm">Upload a logo and products. Describe the scene (e.g. "People at a booth") for better results.</p>
                        </div>
                    ) : (
                        <div>
                             <div className="flex justify-between items-center mb-6">
                                 <h3 className="text-xl font-bold text-white">Generated Visuals</h3>
                             </div>
                             {/* ... Results Display (Preserved) ... */}
                             {groupResult && (
                                 <div className="bg-gray-950 rounded-xl overflow-hidden shadow-2xl border border-gray-800 mb-6">
                                     <div className="relative">
                                        <img src={groupResult} className={`w-full object-cover transition-opacity ${isRefining['group'] ? 'opacity-50' : 'opacity-100'}`} alt="Group Mockup" />
                                        {isRefining['group'] && (
                                            <div className="absolute inset-0 flex items-center justify-center">
                                                <div className="animate-spin rounded-full h-12 w-12 border-4 border-sky-500 border-t-transparent"></div>
                                            </div>
                                        )}
                                     </div>
                                     <div className="p-4 bg-gray-900 space-y-3">
                                         <div className="flex justify-between items-center">
                                             <span className="font-bold text-white">Group Composite</span>
                                             <button onClick={() => handleDownload(groupResult, 'group')} className="bg-white text-gray-900 px-4 py-2 rounded-lg text-sm font-bold hover:bg-gray-200">Download</button>
                                         </div>
                                         <div className="relative">
                                             <input 
                                                type="text" 
                                                placeholder="Refine..." 
                                                className="w-full bg-gray-950 border border-gray-700 rounded-lg pl-3 pr-10 py-2 text-sm text-white focus:border-sky-500 outline-none"
                                                value={refineInputs['group'] || ''}
                                                onChange={e => setRefineInputs(prev => ({...prev, group: e.target.value}))}
                                                onKeyDown={e => e.key === 'Enter' && handleRefine('group', 'group')}
                                                disabled={isRefining['group']}
                                             />
                                             <button 
                                                onClick={() => handleRefine('group', 'group')}
                                                disabled={!refineInputs['group'] || isRefining['group']}
                                                className="absolute right-1 top-1 p-1.5 text-sky-500 hover:text-white hover:bg-sky-600 rounded transition-colors disabled:opacity-30"
                                             >
                                                 <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M13 10V3L4 14h7v7l9-11h-7z" /></svg>
                                             </button>
                                         </div>
                                     </div>
                                 </div>
                             )}
                             {/* ... Individual Results ... */}
                             {individualResults.length > 0 && (
                                 <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                                     {individualResults.map((res, idx) => (
                                         <div key={res.id} className="bg-gray-950 rounded-xl overflow-hidden shadow-xl border border-gray-800 flex flex-col">
                                             <div className="aspect-square relative">
                                                <img src={res.url} className={`w-full h-full object-cover transition-opacity ${isRefining[res.id] ? 'opacity-50' : 'opacity-100'}`} alt={res.name} />
                                                {isRefining[res.id] && (
                                                    <div className="absolute inset-0 flex items-center justify-center">
                                                        <div className="animate-spin rounded-full h-8 w-8 border-2 border-sky-500 border-t-transparent"></div>
                                                    </div>
                                                )}
                                             </div>
                                             <div className="p-4 bg-gray-900 mt-auto space-y-3">
                                                 <div className="flex justify-between items-center">
                                                     <span className="font-bold text-white text-sm truncate pr-2">{res.name}</span>
                                                     <button onClick={() => handleDownload(res.url, res.name)} className="bg-gray-800 text-white border border-gray-700 px-3 py-1.5 rounded-lg text-xs font-bold hover:bg-gray-700">Download</button>
                                                 </div>
                                                 <div className="relative">
                                                     <input 
                                                        type="text" 
                                                        placeholder="Adjust..." 
                                                        className="w-full bg-gray-950 border border-gray-700 rounded-lg pl-3 pr-8 py-1.5 text-xs text-white focus:border-sky-500 outline-none"
                                                        value={refineInputs[res.id] || ''}
                                                        onChange={e => setRefineInputs(prev => ({...prev, [res.id]: e.target.value}))}
                                                        onKeyDown={e => e.key === 'Enter' && handleRefine('individual', res.id)}
                                                        disabled={isRefining[res.id]}
                                                     />
                                                     <button 
                                                        onClick={() => handleRefine('individual', res.id)}
                                                        disabled={!refineInputs[res.id] || isRefining[res.id]}
                                                        className="absolute right-1 top-1 p-0.5 text-sky-500 hover:text-white hover:bg-sky-600 rounded transition-colors disabled:opacity-30"
                                                     >
                                                         <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M13 10V3L4 14h7v7l9-11h-7z" /></svg>
                                                     </button>
                                                 </div>
                                             </div>
                                         </div>
                                     ))}
                                 </div>
                             )}
                        </div>
                    )}
                </div>
                
                {/* 2. CREATIVE STRATEGY (Content preserved, just ensure it renders if available) */}
                {creativeStrategy && (
                    <div className="bg-gray-900 border border-pink-500/30 rounded-2xl p-8 animate-fade-in shadow-2xl relative overflow-hidden">
                        {/* ... Strategy Output ... */}
                        <div className="absolute top-0 right-0 w-32 h-32 bg-pink-500/10 rounded-full blur-3xl -mr-10 -mt-10 pointer-events-none"></div>
                        <div className="flex items-center gap-3 mb-6 relative z-10">
                            <span className="bg-pink-500 text-white p-2 rounded-lg shadow-lg">
                                <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9.663 17h4.673M12 3v1m6.364 1.636l-.707.707M21 12h-1M4 12H3m3.343-5.657l-.707-.707m2.828 9.9a5 5 0 117.072 0l-.548.547A3.374 3.374 0 0014 18.469V19a2 2 0 11-4 0v-.531c0-.895-.356-1.754-.988-2.386l-.548-.547z" /></svg>
                            </span>
                            <h3 className="text-2xl font-bold text-white">Visual Concept Board</h3>
                        </div>
                        {/* ... Rest of strategy ... */}
                        <div className="mb-8">
                            <h4 className="text-xs font-bold text-pink-400 uppercase mb-3 tracking-wider">The "Twilio" Hook</h4>
                            <div className="bg-gray-950 p-6 rounded-xl border border-gray-800 relative group">
                                <div className="text-gray-300 italic text-sm leading-relaxed whitespace-pre-wrap">"{creativeStrategy.twilioHook}"</div>
                                <button onClick={() => {navigator.clipboard.writeText(creativeStrategy.twilioHook); alert("Hook copied!")}} className="absolute top-3 right-3 opacity-0 group-hover:opacity-100 bg-gray-800 hover:bg-gray-700 text-xs text-white px-2 py-1 rounded transition-all">Copy</button>
                            </div>
                        </div>
                        {/* ... Visual Psych ... */}
                        <div className="mb-8 grid grid-cols-1 md:grid-cols-3 gap-4">
                            <div className="bg-gray-800/50 p-4 rounded-xl border border-gray-700">
                                <h5 className="text-[10px] font-bold text-gray-400 uppercase mb-1">Vibe Check</h5>
                                <p className="text-sm font-bold text-white">{creativeStrategy.visualPsychology.vibe}</p>
                            </div>
                            <div className="bg-gray-800/50 p-4 rounded-xl border border-gray-700">
                                <h5 className="text-[10px] font-bold text-gray-400 uppercase mb-1">Color Theory</h5>
                                <p className="text-xs text-gray-300">{creativeStrategy.visualPsychology.colorTheory}</p>
                            </div>
                            <div className="bg-gray-800/50 p-4 rounded-xl border border-gray-700">
                                <h5 className="text-[10px] font-bold text-gray-400 uppercase mb-1">Desk Real Estate</h5>
                                <p className="text-xs text-gray-300">{creativeStrategy.visualPsychology.deskRealEstate}</p>
                            </div>
                        </div>
                        {/* GIF Section */}
                        {creativeStrategy.gifBlueprint && (
                            <div className="mb-8">
                                <div className="flex justify-between items-center mb-4">
                                    <h4 className="text-xs font-bold text-pink-400 uppercase tracking-wider flex items-center gap-2"><span>🎥</span> 5-Second Silent GIF Blueprint</h4>
                                    <button onClick={handleGenerateGif} disabled={isGeneratingGif} className="bg-pink-600 hover:bg-pink-500 text-white text-xs font-bold px-3 py-1.5 rounded-lg shadow transition-all flex items-center disabled:opacity-50">Render GIF</button>
                                </div>
                                {generatedGifUrl && (
                                    <div className="bg-gray-950 border border-pink-500/50 rounded-xl p-4 mb-6 flex flex-col md:flex-row gap-6 items-center animate-fade-in shadow-[0_0_20px_rgba(236,72,153,0.2)]">
                                        <div className="w-48 h-48 bg-white rounded-lg overflow-hidden flex-shrink-0 border-4 border-gray-900"><img src={generatedGifUrl} alt="Generated GIF" className="w-full h-full object-cover" /></div>
                                        <div className="flex-grow">
                                            <h5 className="text-white font-bold text-lg mb-1">GIF Ready!</h5>
                                            <button onClick={handleDownloadGif} className="bg-white text-pink-600 hover:bg-gray-100 font-bold px-4 py-2 rounded-lg text-sm transition-colors">Download GIF File</button>
                                        </div>
                                    </div>
                                )}
                                {/* Storyboard Grid */}
                                <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                                    {['frame1', 'frame2', 'frame3'].map((fKey, idx) => {
                                        const frame = (creativeStrategy.gifBlueprint as any)[fKey];
                                        return (
                                            <div key={fKey} className="bg-gray-950 border border-gray-800 rounded-xl p-4 flex flex-col h-full relative overflow-hidden group hover:border-pink-500/50 transition-colors">
                                                <div className="text-[10px] font-mono text-gray-500 mb-2">{idx === 0 ? '0.0s - 1.5s' : idx === 1 ? '1.5s - 3.5s' : '3.5s - 5.0s'}</div>
                                                <div className="bg-gray-200 aspect-video rounded-lg mb-3 flex items-center justify-center p-2 relative overflow-hidden">
                                                    <div className="absolute inset-0 bg-white/90 backdrop-blur-sm z-0"></div>
                                                    <span className="relative z-10 text-black font-black text-xl text-center leading-none uppercase drop-shadow-sm">{frame.textOverlay}</span>
                                                </div>
                                                <div className="space-y-2 mt-auto">
                                                    <div><span className="text-[9px] text-gray-500 uppercase font-bold block">Visual</span><p className="text-xs text-gray-300 leading-tight">{frame.visual}</p></div>
                                                </div>
                                            </div>
                                        )
                                    })}
                                </div>
                            </div>
                        )}
                        {/* Breakdown */}
                        <div>
                            <h4 className="text-xs font-bold text-pink-400 uppercase mb-3 tracking-wider">📦 The "Why" Breakdown</h4>
                            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                                {creativeStrategy.productBreakdown.map((item, i) => (
                                    <div key={i} className="bg-gray-950 p-3 rounded-lg border-l-2 border-pink-500">
                                        <div className="text-xs font-bold text-white mb-1">{item.item}</div>
                                        <div className="text-xs text-gray-400">{item.benefit}</div>
                                    </div>
                                ))}
                            </div>
                        </div>
                    </div>
                )}
            </div>
        </div>
    </div>
  );
};

export default QuickVisual;