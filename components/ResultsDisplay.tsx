
import React, { useState } from 'react';
import { GeneratedResult, ProductDetails } from '../types';

interface ResultsDisplayProps {
  products: ProductDetails[];
  images: GeneratedResult[];
  onDownload: (url: string, id: string) => void;
  onRestart: () => void;
  onCreateVisionBoard: (url: string, product: ProductDetails) => void;
  onCreateCollection: (selectedImages: { product: ProductDetails, url: string }[]) => void;
  onRefine: (imageId: string, instruction: string) => void;
}

const ResultsDisplay: React.FC<ResultsDisplayProps> = ({ 
    products, 
    images, 
    onDownload, 
    onRestart, 
    onCreateVisionBoard, 
    onCreateCollection,
    onRefine
}) => {
  // Collection Selection
  const [collectionSelection, setCollectionSelection] = useState<Set<string>>(new Set());
  
  // Refinement State
  const [refineInputs, setRefineInputs] = useState<{ [imgId: string]: string }>({});
  const [refiningIds, setRefiningIds] = useState<Set<string>>(new Set());

  const toggleCollectionSelection = (imgId: string) => {
    const newSet = new Set(collectionSelection);
    if (newSet.has(imgId)) newSet.delete(imgId);
    else newSet.add(imgId);
    setCollectionSelection(newSet);
  };

  const handleCreateCollection = () => {
    const selectedData: { product: ProductDetails, url: string }[] = [];
    images.forEach(img => {
        if (collectionSelection.has(img.id)) {
            const prod = products.find(p => p.id === img.productId);
            if (prod) selectedData.push({ product: prod, url: img.url });
        }
    });
    onCreateCollection(selectedData);
  };

  const handleRefineSubmit = async (imgId: string) => {
      const instruction = refineInputs[imgId];
      if (!instruction) return;
      
      setRefiningIds(prev => new Set(prev).add(imgId));
      await onRefine(imgId, instruction);
      setRefiningIds(prev => {
          const newSet = new Set(prev);
          newSet.delete(imgId);
          return newSet;
      });
      // Clear input
      setRefineInputs(prev => ({ ...prev, [imgId]: '' }));
  };

  return (
    <div className="w-full max-w-7xl mx-auto animate-fade-in-up pb-20">
      <div className="flex justify-between items-center mb-8 bg-gray-900/50 p-6 rounded-2xl border border-gray-800 sticky top-0 z-30 backdrop-blur-md">
        <div>
            <h2 className="text-3xl font-bold text-white">Visual Results</h2>
            <p className="text-gray-400 text-sm mt-1">Refine images with text or select for your Collection.</p>
        </div>
        <div className="flex gap-4">
             {collectionSelection.size > 1 && (
                 <button
                    onClick={handleCreateCollection}
                    className="px-6 py-3 bg-gradient-to-r from-purple-600 to-indigo-600 text-white font-bold rounded-xl shadow-lg hover:shadow-purple-500/20 transition-all flex items-center"
                 >
                    <svg className="w-5 h-5 mr-2" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 11H5m14 0a2 2 0 012 2v6a2 2 0 01-2 2H5a2 2 0 01-2-2v-6a2 2 0 012-2m14 0V9a2 2 0 00-2-2M5 11V9a2 2 0 012-2m0 0V5a2 2 0 012-2h6a2 2 0 012 2v2M7 7h10" /></svg>
                    Create Collection ({collectionSelection.size})
                 </button>
             )}

            <button 
                onClick={onRestart}
                className="px-4 py-2 border border-gray-700 rounded-lg text-gray-300 hover:bg-gray-800 hover:text-white transition-colors text-sm font-medium flex items-center"
            >
                <svg className="w-4 h-4 mr-2" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 4v5h.582m15.356 2A8.001 8.001 0 004.582 9m0 0H9m11 11v-5h-.581m0 0a8.003 8.003 0 01-15.357-2m15.357 2H15" /></svg>
                New Project
            </button>
        </div>
      </div>

      <div className="space-y-12">
        {products.map((product) => {
            const productImages = images.filter(img => img.productId === product.id);
            if(productImages.length === 0) return null;

            return (
                <div key={product.id} className="border-b border-gray-800 pb-12 last:border-0">
                    <div className="flex items-center gap-4 mb-6">
                        <div className="w-16 h-16 rounded-xl bg-gray-800 overflow-hidden border border-gray-700 shadow-lg">
                             <img src={product.referenceImageBase64} className="w-full h-full object-cover" alt="ref" />
                        </div>
                        <div>
                            <h3 className="text-2xl font-bold text-white">{product.productType}</h3>
                            <div className="flex gap-4 text-xs text-gray-500 mt-1">
                                {product.decorationPosition && <span className="bg-gray-900 px-2 py-1 rounded">Pos: {product.decorationPosition}</span>}
                                {product.productDimensions && <span className="bg-gray-900 px-2 py-1 rounded">Size: {product.productDimensions}</span>}
                            </div>
                        </div>
                    </div>

                    <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-8">
                        {productImages.map((img, index) => {
                            const isSelected = collectionSelection.has(img.id);
                            const isRefining = refiningIds.has(img.id);
                            
                            return (
                                <div key={img.id} className="flex flex-col gap-3">
                                    <div className={`group relative bg-gray-900 rounded-2xl overflow-hidden border shadow-2xl transition-all
                                        ${isSelected ? 'border-purple-500 ring-2 ring-purple-500/50' : 'border-gray-800'}
                                    `}>
                                        {/* Selection Checkbox */}
                                        <div className="absolute top-3 right-3 z-20">
                                            <button 
                                                onClick={() => toggleCollectionSelection(img.id)}
                                                className={`w-8 h-8 rounded-full flex items-center justify-center border transition-all
                                                    ${isSelected ? 'bg-purple-500 border-purple-400 text-white' : 'bg-black/50 border-white/30 text-transparent hover:border-white/80'}
                                                `}
                                            >
                                                <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={3} d="M5 13l4 4L19 7" /></svg>
                                            </button>
                                        </div>

                                        <div className="aspect-square w-full bg-gray-950 relative">
                                            <img src={img.url} alt={`Result`} className={`w-full h-full object-cover transition-opacity ${isRefining ? 'opacity-50' : 'opacity-100'}`} />
                                            
                                            {isRefining && (
                                                <div className="absolute inset-0 flex items-center justify-center">
                                                    <div className="animate-spin rounded-full h-12 w-12 border-4 border-sky-500 border-t-transparent"></div>
                                                </div>
                                            )}

                                            {/* Hover Actions */}
                                            <div className="absolute inset-0 bg-gradient-to-t from-black/90 via-black/40 to-transparent opacity-0 group-hover:opacity-100 transition-opacity duration-300 flex flex-col items-center justify-end p-6 space-y-3">
                                                <button
                                                    onClick={() => onCreateVisionBoard(img.url, product)}
                                                    className="w-full py-3 bg-sky-600 hover:bg-sky-500 text-white font-bold rounded-xl shadow-lg transition-all text-sm"
                                                >
                                                    Single Vision Board
                                                </button>
                                                <button
                                                    onClick={() => onDownload(img.url, img.id)}
                                                    className="w-full py-3 bg-white/10 backdrop-blur-md border border-white/20 text-white font-semibold rounded-xl hover:bg-white/20 transition-colors text-sm"
                                                >
                                                    Download
                                                </button>
                                            </div>
                                        </div>
                                    </div>
                                    
                                    {/* Refinement Box */}
                                    <div className="relative">
                                        <input
                                            type="text"
                                            value={refineInputs[img.id] || ''}
                                            onChange={(e) => setRefineInputs(prev => ({...prev, [img.id]: e.target.value}))}
                                            onKeyDown={(e) => e.key === 'Enter' && handleRefineSubmit(img.id)}
                                            placeholder="Ex: Make it brighter, add festive lights..."
                                            className="w-full bg-gray-900 border border-gray-700 rounded-lg pl-4 pr-10 py-3 text-sm text-gray-300 focus:border-sky-500 focus:ring-1 focus:ring-sky-500 outline-none"
                                            disabled={isRefining}
                                        />
                                        <button 
                                            onClick={() => handleRefineSubmit(img.id)}
                                            disabled={!refineInputs[img.id] || isRefining}
                                            className="absolute right-2 top-2 p-1.5 text-sky-500 hover:text-white hover:bg-sky-600 rounded-md transition-all disabled:opacity-30 disabled:hover:bg-transparent disabled:hover:text-sky-500"
                                            title="Generate Variation"
                                        >
                                            <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M13 10V3L4 14h7v7l9-11h-7z" /></svg>
                                        </button>
                                    </div>
                                </div>
                            );
                        })}
                    </div>
                </div>
            );
        })}
      </div>
    </div>
  );
};

export default ResultsDisplay;
