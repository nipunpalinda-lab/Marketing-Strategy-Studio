
import React, { useState, useRef, useEffect } from 'react';
import { VisionBoardData, ProductDetails } from '../types';
import { DEFAULT_LOGO, DEFAULT_WATERMARK } from '../brandingDefaults';

interface VisionBoardFormProps {
  selectedImage: string;
  initialProductData: ProductDetails; // Passed to pre-fill
  onSubmit: (data: VisionBoardData) => void;
  onCancel: () => void;
  onRestart: () => void;
  initialCompany?: string;
}

// Color Options
const THEME_COLORS = [
  { hex: '#002B45', name: 'Navy (Default)' },
  { hex: '#00434f', name: 'Deep Teal' },
  { hex: '#0072a1', name: 'Bright Blue' },
  { hex: '#07ab76', name: 'Green' },
  { hex: '#7c87bf', name: 'Lavender' },
  { hex: '#e89300', name: 'Gold' },
];

const VisionBoardForm: React.FC<VisionBoardFormProps> = ({ 
  selectedImage, 
  initialProductData,
  onSubmit, 
  onCancel,
  onRestart,
  initialCompany = ''
}) => {
  const savedLogo = localStorage.getItem('lumina_logo') || DEFAULT_LOGO;
  const savedWatermark = localStorage.getItem('lumina_watermark') || DEFAULT_WATERMARK;

  const [formData, setFormData] = useState<VisionBoardData>({
    clientName: initialCompany,
    clientContact: '',
    productName: initialProductData.productType,
    keyFeatures: ['Sustainable materials', 'High durability', 'Premium finish'], 
    decorationType: 'Full Color Print',
    decorationPosition: initialProductData.decorationPosition || '',
    productDimensions: initialProductData.productDimensions || '',
    logoBase64: savedLogo,
    watermarkBase64: savedWatermark,
    themeColor: THEME_COLORS[0].hex
  });
  
  const [featuresText, setFeaturesText] = useState(
    'Sustainable materials\nHigh durability\nPremium finish'
  );

  const [logoPreview, setLogoPreview] = useState<string | null>(savedLogo || null);
  const [watermarkPreview, setWatermarkPreview] = useState<string | null>(savedWatermark || null);
  
  const logoInputRef = useRef<HTMLInputElement>(null);
  const watermarkInputRef = useRef<HTMLInputElement>(null);

  const handleFeaturesChange = (text: string) => {
    setFeaturesText(text);
    setFormData(prev => ({
      ...prev,
      keyFeatures: text.split('\n').filter(line => line.trim() !== '')
    }));
  };

  const handleFileUpload = (e: React.ChangeEvent<HTMLInputElement>, type: 'logo' | 'watermark') => {
    if (e.target.files && e.target.files[0]) {
      const file = e.target.files[0];
      const reader = new FileReader();
      reader.onloadend = () => {
        const result = reader.result as string;
        if (type === 'logo') {
          setLogoPreview(result);
          setFormData(prev => ({ ...prev, logoBase64: result }));
          localStorage.setItem('lumina_logo', result);
        } else {
          setWatermarkPreview(result);
          setFormData(prev => ({ ...prev, watermarkBase64: result }));
          localStorage.setItem('lumina_watermark', result);
        }
      };
      reader.readAsDataURL(file);
    }
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    onSubmit(formData);
  };

  return (
    <div className="w-full max-w-6xl mx-auto grid grid-cols-1 lg:grid-cols-2 gap-8 animate-fade-in-up">
        
        {/* Left: Preview */}
        <div className="bg-gray-900/50 backdrop-blur-md border border-gray-800 rounded-2xl p-8 flex flex-col items-center justify-center">
            <h3 className="text-gray-400 text-xs font-bold uppercase tracking-wider mb-4 w-full text-left">Image Preview</h3>
            <div className="w-full aspect-[3/4] bg-gray-950 rounded-lg overflow-hidden border border-gray-800 shadow-2xl relative group">
                <img src={selectedImage} alt="Selected" className="w-full h-full object-cover" />
                <div 
                    className="absolute bottom-0 left-0 right-0 h-1/3 flex flex-col p-6 transition-colors duration-300"
                    style={{ backgroundColor: formData.themeColor || '#002B45' }}
                >
                    <div className="text-white font-bold text-2xl mb-2 truncate">{formData.productName || 'Product Name'}</div>
                    <div className="grid grid-cols-2 gap-4 text-[10px] text-gray-300 mb-4">
                        <div>
                            <div className="font-bold text-white/80">CLIENT</div>
                            <div>{formData.clientName || 'Client Name'}</div>
                        </div>
                        <div>
                            <div className="font-bold text-white/80">SPECS</div>
                            <div className="truncate">{formData.decorationPosition || 'N/A'}</div>
                        </div>
                    </div>
                    
                    <div className="mt-auto flex justify-between items-end">
                       {logoPreview ? (
                           <img src={logoPreview} className="h-4 object-contain" alt="Logo" />
                       ) : (
                           <div className="text-[8px] text-gray-500">Promotion Products</div>
                       )}
                    </div>
                    
                    {watermarkPreview && (
                        <div className="absolute right-[-20px] top-[20px] opacity-10 pointer-events-none">
                             <img src={watermarkPreview} className="w-24 h-24 object-contain" alt="WM" />
                        </div>
                    )}
                </div>
            </div>
            <p className="text-xs text-gray-500 mt-4 text-center">
                This visual is an approximation. The final PDF will be high resolution.
            </p>
        </div>

        {/* Right: Form */}
        <div className="bg-gray-900/80 backdrop-blur-xl border border-gray-800 rounded-2xl p-8 shadow-2xl overflow-y-auto max-h-[800px]">
            <div className="flex justify-between items-center mb-6">
                <h2 className="text-2xl font-bold text-white">Create Vision Board</h2>
                <button onClick={onCancel} className="text-gray-400 hover:text-white transition-colors">
                    <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" /></svg>
                </button>
            </div>

            <form onSubmit={handleSubmit} className="space-y-5">
                <div className="space-y-2">
                    <label className="text-xs font-bold text-gray-400 uppercase">Accent Color</label>
                    <div className="flex flex-wrap gap-3">
                        {THEME_COLORS.map((color) => (
                            <button
                                key={color.hex}
                                type="button"
                                onClick={() => setFormData(prev => ({ ...prev, themeColor: color.hex }))}
                                className={`w-10 h-10 rounded-full border-2 transition-all duration-200 shadow-lg focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-offset-gray-900 focus:ring-gray-400
                                    ${formData.themeColor === color.hex ? 'border-white scale-110' : 'border-transparent hover:scale-105'}
                                `}
                                style={{ backgroundColor: color.hex }}
                                title={color.name}
                            />
                        ))}
                    </div>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
                    <div className="space-y-2">
                        <label className="text-xs font-bold text-gray-400 uppercase">Client Name</label>
                        <input
                            type="text"
                            value={formData.clientName}
                            onChange={e => setFormData({...formData, clientName: e.target.value})}
                            className="w-full bg-gray-950/50 border border-gray-700 rounded-lg px-4 py-2 text-white focus:ring-2 focus:ring-sky-500 outline-none"
                            required
                        />
                    </div>
                    <div className="space-y-2">
                        <label className="text-xs font-bold text-gray-400 uppercase">Client Contact</label>
                        <input
                            type="text"
                            value={formData.clientContact}
                            onChange={e => setFormData({...formData, clientContact: e.target.value})}
                            className="w-full bg-gray-950/50 border border-gray-700 rounded-lg px-4 py-2 text-white focus:ring-2 focus:ring-sky-500 outline-none"
                            placeholder="e.g. Jane Doe"
                            required
                        />
                    </div>
                </div>

                <div className="space-y-2">
                    <label className="text-xs font-bold text-gray-400 uppercase">Product Name (Title)</label>
                    <input
                        type="text"
                        value={formData.productName}
                        onChange={e => setFormData({...formData, productName: e.target.value})}
                        className="w-full bg-gray-950/50 border border-gray-700 rounded-lg px-4 py-2 text-white focus:ring-2 focus:ring-sky-500 outline-none font-bold"
                        required
                    />
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
                    <div className="space-y-2">
                        <label className="text-xs font-bold text-gray-400 uppercase">Decoration Type</label>
                        <input
                            type="text"
                            value={formData.decorationType}
                            onChange={e => setFormData({...formData, decorationType: e.target.value})}
                            className="w-full bg-gray-950/50 border border-gray-700 rounded-lg px-4 py-2 text-white focus:ring-2 focus:ring-sky-500 outline-none"
                        />
                    </div>
                     <div className="space-y-2">
                        <label className="text-xs font-bold text-gray-400 uppercase">Deco Position</label>
                        <input
                            type="text"
                            value={formData.decorationPosition || ''}
                            onChange={e => setFormData({...formData, decorationPosition: e.target.value})}
                            className="w-full bg-gray-950/50 border border-gray-700 rounded-lg px-4 py-2 text-white focus:ring-2 focus:ring-sky-500 outline-none"
                            placeholder="e.g. Front Center"
                        />
                    </div>
                </div>
                 <div className="space-y-2">
                    <label className="text-xs font-bold text-gray-400 uppercase">Product Dimensions</label>
                    <input
                        type="text"
                        value={formData.productDimensions || ''}
                        onChange={e => setFormData({...formData, productDimensions: e.target.value})}
                        className="w-full bg-gray-950/50 border border-gray-700 rounded-lg px-4 py-2 text-white focus:ring-2 focus:ring-sky-500 outline-none"
                        placeholder="e.g. 30cm Width"
                    />
                </div>

                <div className="space-y-2">
                    <label className="text-xs font-bold text-gray-400 uppercase">Key Features</label>
                    <textarea
                        value={featuresText}
                        onChange={e => handleFeaturesChange(e.target.value)}
                        className="w-full h-20 bg-gray-950/50 border border-gray-700 rounded-lg px-4 py-2 text-white focus:ring-2 focus:ring-sky-500 outline-none resize-none"
                    />
                </div>

                {/* Hidden File Inputs triggered by custom UI if needed, but we rely on single-setup logic or local storage defaults here */}
                
                <div className="pt-4 flex gap-3">
                    <button type="button" onClick={onCancel} className="flex-1 py-3 border border-gray-600 text-gray-300 rounded-xl font-bold hover:bg-gray-800 transition-all">Back</button>
                    <button type="submit" className="flex-[2] py-3 bg-gradient-to-r from-sky-500 to-blue-600 text-white rounded-xl font-bold hover:shadow-lg transition-all flex items-center justify-center">
                        Download PDF
                    </button>
                </div>
            </form>
        </div>
    </div>
  );
};

export default VisionBoardForm;
