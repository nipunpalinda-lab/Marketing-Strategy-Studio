
import React, { useState, useEffect } from 'react';
import { ProductDetails } from '../types';

interface PromptSelectionProps {
  products: ProductDetails[];
  generatedPromptsMap: { [productId: string]: string[] }; // Map product ID to prompts
  onGenerate: (selectedPrompts: { [productId: string]: string }) => void;
  onRefresh: (productId: string) => void;
}

const PromptSelection: React.FC<PromptSelectionProps> = ({ products, generatedPromptsMap, onGenerate, onRefresh }) => {
  const [activeTabId, setActiveTabId] = useState<string>('');
  
  // Store the selected prompt text for each product
  const [selections, setSelections] = useState<{ [productId: string]: { index: number, text: string } }>({});

  // Initialize defaults
  useEffect(() => {
    const initialSelections: any = {};
    if (products && products.length > 0) {
        // Set active tab if not set
        if (!activeTabId) setActiveTabId(products[0].id);

        products.forEach(p => {
            const prompts = generatedPromptsMap[p.id] || [];
            if (prompts.length > 0 && !selections[p.id]) {
                initialSelections[p.id] = { index: 0, text: prompts[0] };
            }
        });
        setSelections(prev => ({ ...prev, ...initialSelections }));
    }
  }, [products, generatedPromptsMap]);

  const handleSelect = (productId: string, index: number, text: string) => {
    setSelections(prev => ({
        ...prev,
        [productId]: { index, text }
    }));
  };

  const handleTextEdit = (productId: string, text: string) => {
    setSelections(prev => ({
        ...prev,
        [productId]: { ...prev[productId], text }
    }));
  };

  const handleFinalSubmit = () => {
      const finalMap: { [key: string]: string } = {};
      products.forEach(p => {
          finalMap[p.id] = selections[p.id]?.text || (generatedPromptsMap[p.id]?.[0] || "");
      });
      onGenerate(finalMap);
  };

  // Safe fallback if products is somehow empty/undefined
  if (!products || products.length === 0) {
      return <div className="p-8 text-center text-gray-500">No products to select prompts for.</div>;
  }

  const activeProduct = products.find(p => p.id === activeTabId) || products[0];
  const activePrompts = generatedPromptsMap[activeProduct.id] || [];
  const activeSelection = selections[activeProduct.id] || { index: 0, text: "" };

  return (
    <div className="w-full max-w-6xl mx-auto flex flex-col gap-6">
      
      {/* Product Tabs (Only if multiple) */}
      {products.length > 1 && (
          <div className="flex space-x-2 overflow-x-auto pb-2 border-b border-gray-800">
              {products.map(p => (
                  <button
                    key={p.id}
                    onClick={() => setActiveTabId(p.id)}
                    className={`px-4 py-2 rounded-t-lg font-medium text-sm whitespace-nowrap transition-colors
                        ${activeTabId === p.id 
                            ? 'bg-gray-800 text-white border-b-2 border-sky-500' 
                            : 'bg-transparent text-gray-500 hover:text-gray-300'
                        }
                    `}
                  >
                      {p.productType}
                  </button>
              ))}
          </div>
      )}

      <div className="flex flex-col lg:flex-row gap-8 items-start animate-fade-in">
        {/* Left Column: Preview & Selection - UPDATED BG */}
        <div className="w-full lg:w-1/3 space-y-6">
            <div className="bg-gray-900 border border-gray-800 rounded-2xl p-6">
                <h3 className="text-gray-400 text-xs font-bold uppercase tracking-wider mb-3">Reference: {activeProduct.productType}</h3>
                <div className="rounded-lg overflow-hidden border border-gray-700 bg-gray-950/50 aspect-square flex items-center justify-center">
                    <img src={activeProduct.referenceImageBase64} alt="Reference" className="max-w-full max-h-full object-contain" />
                </div>
            </div>

            <div className="bg-gray-900 border border-gray-800 rounded-2xl p-6">
                <div className="flex items-center justify-between mb-4">
                    <h3 className="text-white font-bold">Concept Options</h3>
                    <button onClick={() => onRefresh(activeProduct.id)} className="text-sky-400 hover:text-sky-300 text-sm flex items-center transition-colors">
                        <svg className="w-4 h-4 mr-1" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 4v5h.582m15.356 2A8.001 8.001 0 004.582 9m0 0H9m11 11v-5h-.581m0 0a8.003 8.003 0 01-15.357-2m15.357 2H15" /></svg>
                        Refresh
                    </button>
                </div>
                <div className="space-y-3">
                    {activePrompts.map((prompt, idx) => (
                        <button
                            key={idx}
                            onClick={() => handleSelect(activeProduct.id, idx, prompt)}
                            className={`w-full text-left p-4 rounded-xl text-sm transition-all duration-200 border
                                ${activeSelection.index === idx 
                                    ? 'bg-sky-900/20 border-sky-500/50 text-sky-100 shadow-[0_0_15px_rgba(14,165,233,0.15)]' 
                                    : 'bg-gray-950/30 border-gray-800 text-gray-400 hover:bg-gray-800 hover:text-gray-300'
                                }
                            `}
                        >
                            <div className="font-semibold mb-1">Concept {idx + 1}</div>
                            <div className="line-clamp-2 text-xs opacity-80">{prompt}</div>
                        </button>
                    ))}
                </div>
            </div>
        </div>

        {/* Right Column: Edit & Action */}
        <div className="w-full lg:w-2/3 bg-gray-900/80 backdrop-blur-xl border border-gray-800 rounded-2xl p-8 shadow-2xl flex flex-col h-full min-h-[500px]">
            <h2 className="text-2xl font-bold text-white mb-2">Refine Direction: {activeProduct.productType}</h2>
            <p className="text-gray-400 text-sm mb-6">Fine-tune the AI Creative Director's suggestion before generating.</p>

            <div className="flex-grow">
                <label className="text-xs font-bold text-sky-500 uppercase tracking-wider mb-2 block">Selected Prompt</label>
                <textarea
                    value={activeSelection.text}
                    onChange={(e) => handleTextEdit(activeProduct.id, e.target.value)}
                    className="w-full h-64 bg-gray-950/50 border border-gray-700 rounded-xl p-4 text-white text-lg leading-relaxed focus:outline-none focus:ring-2 focus:ring-sky-500 resize-none"
                />
            </div>
            
            <div className="mt-8 flex justify-end">
                <button
                    onClick={handleFinalSubmit}
                    className="px-8 py-4 bg-gradient-to-r from-sky-500 to-blue-600 hover:from-sky-400 hover:to-blue-500 text-white font-bold rounded-xl shadow-lg hover:shadow-sky-500/30 transform hover:-translate-y-0.5 transition-all duration-200 flex items-center text-lg"
                >
                    <svg className="w-6 h-6 mr-2" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19.428 15.428a2 2 0 00-1.022-.547l-2.384-.477a6 6 0 00-3.86.517l-.318.158a6 6 0 01-3.86.517L6.05 15.21a2 2 0 00-1.806.547M8 4h8l-1 1v5.172a2 2 0 00.586 1.414l5 5c1.26 1.26.367 3.414-1.415 3.414H4.828c-1.782 0-2.674-2.154-1.414-3.414l5-5A2 2 0 009 10.172V5L8 4z" /></svg>
                    Generate All Concepts
                </button>
            </div>
        </div>
      </div>
    </div>
  );
};

export default PromptSelection;
