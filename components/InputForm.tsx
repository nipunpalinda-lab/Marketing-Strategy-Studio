
import React, { useState, useEffect } from 'react';
import { ProductDetails, CampaignContext } from '../types';
import DragDropZone from './DragDropZone';
import CyberLoading from './CyberLoading';

interface InputFormProps {
  onSubmit: (products: ProductDetails[], context: CampaignContext) => void;
  isProcessing: boolean;
  initialCompany?: string;
  initialProduct?: string;
}

const InputForm: React.FC<InputFormProps> = ({ onSubmit, isProcessing, initialCompany = '', initialProduct = '' }) => {
  // Campaign Context
  const [companyName, setCompanyName] = useState(initialCompany);
  const [usageContext, setUsageContext] = useState('');
  const [clientLogo, setClientLogo] = useState<string | null>(null);
  const [isGroupShot, setIsGroupShot] = useState(false);

  // Products
  const [products, setProducts] = useState<Partial<ProductDetails>[]>(
    [{ id: 'prod_1', productType: initialProduct, decorationPosition: '', productDimensions: '', decorationType: '' }]
  );

  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if(initialCompany) setCompanyName(initialCompany);
    if(initialProduct && products.length > 0) {
        const newProds = [...products];
        newProds[0].productType = initialProduct;
        setProducts(newProds);
    }
  }, [initialCompany, initialProduct]);

  const addProductSlot = () => {
    if (products.length >= 4) return;
    setProducts([...products, { id: `prod_${Date.now()}`, productType: '', decorationPosition: '', productDimensions: '', decorationType: '' }]);
  };

  const removeProductSlot = (index: number) => {
    if (products.length <= 1) return;
    const newProds = [...products];
    newProds.splice(index, 1);
    setProducts(newProds);
  };

  const updateProduct = (index: number, field: keyof ProductDetails, value: string) => {
    const newProds = [...products];
    newProds[index] = { ...newProds[index], [field]: value };
    setProducts(newProds);
  };

  const handleProductImage = (file: File, index: number) => {
    setError(null);
    if (file.size > 4 * 1024 * 1024) {
      setError("Image must be smaller than 4MB.");
      return;
    }
    const reader = new FileReader();
    reader.onloadend = () => {
      const res = reader.result as string;
      const base64Raw = res.split(',')[1];
      const mimeType = res.split(';')[0].split(':')[1];
      
      const newProds = [...products];
      newProds[index] = {
          ...newProds[index],
          referenceImageBase64: res,
          referenceImageRaw: base64Raw,
          referenceImageMime: mimeType
      };
      setProducts(newProds);
    };
    reader.readAsDataURL(file);
  };

  const handleLogoUpload = (file: File) => {
      const reader = new FileReader();
      reader.onloadend = () => setClientLogo(reader.result as string);
      reader.readAsDataURL(file);
  }

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!companyName) {
      setError("Please enter a Company Name.");
      return;
    }

    const validProducts: ProductDetails[] = [];
    for (const p of products) {
        if (!p.productType || !p.referenceImageBase64 || !p.referenceImageRaw || !p.referenceImageMime) {
             setError("All product slots must have a Name and an Image.");
             return;
        }
        validProducts.push({
            ...p as ProductDetails,
            companyName
        });
    }

    onSubmit(validProducts, { 
        companyName, 
        usageContext: usageContext || "Professional commercial studio setting", 
        clientLogoBase64: clientLogo || undefined,
        isGroupShot 
    });
  };

  return (
    <div className="w-full max-w-6xl mx-auto space-y-8 animate-fade-in-up">
      {isProcessing && <CyberLoading />}
      
      <div className="bg-gray-900/80 backdrop-blur-xl border border-gray-700 rounded-2xl p-8 shadow-2xl">
        <div className="flex justify-between items-start mb-6">
             <h2 className="text-2xl font-bold text-white flex items-center gap-3">
                 <span className="bg-sky-500/20 text-sky-400 w-8 h-8 rounded-full flex items-center justify-center text-sm border border-sky-500/50">1</span>
                 Visual Studio Setup
             </h2>
             <div className="bg-gray-950 p-2 rounded-lg border border-gray-700 flex items-center gap-2">
                 <span className="text-xs font-bold text-gray-300 uppercase mr-1">Lens:</span>
                 <span className="text-xs text-sky-300 font-mono bg-sky-900/40 px-2 py-1 rounded">85mm Prime</span>
                 <span className="text-xs text-sky-300 font-mono bg-sky-900/40 px-2 py-1 rounded">f/5.6</span>
             </div>
        </div>
        
        <form onSubmit={handleSubmit} className="space-y-8">
            {/* Global Settings Grid */}
            <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
                <div className="md:col-span-1">
                     <label className="text-[10px] font-bold text-sky-200 uppercase tracking-wider block mb-2">Client Logo</label>
                     <DragDropZone 
                        onFileSelect={handleLogoUpload} 
                        imagePreview={clientLogo} 
                        heightClass="h-32" 
                        label="Upload Logo"
                        subLabel="Auto-placement"
                     />
                </div>
                <div className="md:col-span-2 space-y-4">
                    <div className="grid grid-cols-2 gap-4">
                        <div>
                            <label className="text-[10px] font-bold text-sky-200 uppercase tracking-wider block mb-2">Company Name</label>
                            <input
                                type="text"
                                value={companyName}
                                onChange={(e) => setCompanyName(e.target.value)}
                                className="w-full bg-gray-950/80 border border-gray-600 text-white rounded-lg px-4 py-3 focus:outline-none focus:ring-2 focus:ring-sky-500 text-sm"
                                placeholder="e.g. Acme Corp"
                                disabled={isProcessing}
                            />
                        </div>
                        <div>
                            <label className="text-[10px] font-bold text-sky-200 uppercase tracking-wider block mb-2">Occasion / Context</label>
                            <input
                                type="text"
                                value={usageContext}
                                onChange={(e) => setUsageContext(e.target.value)}
                                className="w-full bg-gray-950/80 border border-gray-600 text-white rounded-lg px-4 py-3 focus:outline-none focus:ring-2 focus:ring-sky-500 text-sm"
                                placeholder="e.g. Trade Show Table, Executive Gift"
                                disabled={isProcessing}
                            />
                        </div>
                    </div>
                </div>
            </div>

            <div className="border-t border-gray-700"></div>

            {/* Product Grid */}
            <div>
                <div className="flex justify-between items-center mb-4">
                    <h3 className="text-lg font-bold text-white flex items-center gap-2">
                        Products to Visualize
                        <span className="text-xs bg-gray-800 text-gray-300 px-2 py-1 rounded-full">{products.length} / 4</span>
                    </h3>
                    <div className="flex gap-4">
                        {products.length > 1 && (
                            <label className="flex items-center cursor-pointer select-none bg-purple-900/20 border border-purple-500/50 rounded-lg px-3 py-1.5 hover:bg-purple-900/40 transition-colors">
                                <input 
                                    type="checkbox" 
                                    checked={isGroupShot} 
                                    onChange={(e) => setIsGroupShot(e.target.checked)} 
                                    className="form-checkbox h-4 w-4 text-purple-500 rounded border-gray-600 bg-gray-900 mr-2" 
                                />
                                <span className="text-xs font-bold text-purple-300">Composite</span>
                            </label>
                        )}

                        {products.length < 4 && (
                            <button type="button" onClick={addProductSlot} disabled={isProcessing} className="text-sky-400 hover:text-sky-300 text-sm font-bold flex items-center bg-sky-500/10 px-3 py-1.5 rounded-lg border border-sky-500/20">
                                <svg className="w-4 h-4 mr-1" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 6v6m0 0v6m0-6h6m-6 0H6" /></svg>
                                Add Product
                            </button>
                        )}
                    </div>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                    {products.map((prod, idx) => (
                        <div key={prod.id || idx} className="bg-gray-950/50 border border-gray-700 rounded-xl p-5 relative group transition-all hover:border-gray-500">
                            {products.length > 1 && (
                                <button type="button" onClick={() => removeProductSlot(idx)} className="absolute top-3 right-3 text-gray-400 hover:text-red-400 p-1 hover:bg-gray-900 rounded">
                                    <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" /></svg>
                                </button>
                            )}
                            
                            <div className="flex gap-4 items-start">
                                {/* Image Upload */}
                                <div className="flex-shrink-0 w-28">
                                     <DragDropZone 
                                        onFileSelect={(f) => handleProductImage(f, idx)} 
                                        imagePreview={prod.referenceImageBase64} 
                                        label="Image"
                                        subLabel=""
                                        heightClass="h-28"
                                     />
                                </div>

                                {/* Detailed Fields */}
                                <div className="flex-grow space-y-3">
                                    <div>
                                        <label className="text-[10px] font-bold text-gray-300 uppercase">Product Name</label>
                                        <input
                                            type="text"
                                            value={prod.productType}
                                            onChange={(e) => updateProduct(idx, 'productType', e.target.value)}
                                            className="w-full bg-gray-900 border border-gray-600 rounded p-2 text-sm text-white focus:border-sky-500 outline-none"
                                            placeholder="e.g. Tote Bag"
                                        />
                                    </div>
                                    
                                    <div className="grid grid-cols-2 gap-2">
                                         <div>
                                            <label className="text-[10px] font-bold text-gray-300 uppercase">Decoration Type</label>
                                            <select
                                                value={prod.decorationType || ''}
                                                onChange={(e) => updateProduct(idx, 'decorationType', e.target.value)}
                                                className="w-full bg-gray-900 border border-gray-600 rounded p-2 text-xs text-white focus:border-sky-500 outline-none appearance-none"
                                            >
                                                <option value="">Standard Print</option>
                                                <option value="Embroidery">Embroidery</option>
                                                <option value="Laser Engrave">Laser Engrave</option>
                                                <option value="Screen Print">Screen Print</option>
                                                <option value="Deboss">Deboss</option>
                                            </select>
                                        </div>
                                         <div>
                                            <label className="text-[10px] font-bold text-gray-300 uppercase">Dimensions</label>
                                            <input
                                                type="text"
                                                value={prod.productDimensions || ''}
                                                onChange={(e) => updateProduct(idx, 'productDimensions', e.target.value)}
                                                className="w-full bg-gray-900 border border-gray-600 rounded p-2 text-xs text-white focus:border-sky-500 outline-none"
                                                placeholder="e.g. 30x40cm"
                                            />
                                        </div>
                                    </div>
                                    <div>
                                         <label className="text-[10px] font-bold text-gray-300 uppercase">Deco Position</label>
                                         <input
                                                type="text"
                                                value={prod.decorationPosition || ''}
                                                onChange={(e) => updateProduct(idx, 'decorationPosition', e.target.value)}
                                                className="w-full bg-gray-900 border border-gray-600 rounded p-2 text-xs text-white focus:border-sky-500 outline-none"
                                                placeholder="e.g. Front Center Chest"
                                            />
                                    </div>
                                </div>
                            </div>
                        </div>
                    ))}
                </div>
            </div>

            {error && (
                <div className="p-4 bg-red-900/30 border border-red-800 text-red-200 rounded-lg text-sm flex items-center justify-center">
                    <svg className="w-5 h-5 mr-2" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 8v4m0 4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z" /></svg>
                    {error}
                </div>
            )}

            <button
                type="submit"
                disabled={isProcessing}
                className={`w-full py-4 rounded-xl font-bold text-lg shadow-lg transition-all duration-300
                    ${isProcessing 
                    ? 'bg-gray-700 text-gray-400 cursor-not-allowed' 
                    : 'bg-gradient-to-r from-sky-600 to-blue-700 hover:from-sky-500 hover:to-blue-600 text-white hover:shadow-sky-500/25'
                    }
                `}
            >
                Generate Visual Concepts
            </button>
        </form>
      </div>
    </div>
  );
};

export default InputForm;
