
import React, { useState } from 'react';
import DragDropZone from './DragDropZone';
import CyberLoading from './CyberLoading';
import { generateProductVideo } from '../services/geminiService';

const VideoStudio: React.FC = () => {
    const [prompt, setPrompt] = useState('');
    const [startImage, setStartImage] = useState<{ base64: string, raw: string, mime: string } | null>(null);
    const [endImage, setEndImage] = useState<{ base64: string, raw: string, mime: string } | null>(null);
    const [aspectRatio, setAspectRatio] = useState<'16:9' | '9:16'>('16:9');
    const [resolution, setResolution] = useState<'720p' | '1080p'>('1080p');
    
    const [isGenerating, setIsGenerating] = useState(false);
    const [progressMessage, setProgressMessage] = useState('');
    const [videoUrl, setVideoUrl] = useState<string | null>(null);

    const handleStartImageSelect = (file: File) => {
        const reader = new FileReader();
        reader.onloadend = () => {
            const res = reader.result as string;
            setStartImage({
                base64: res,
                raw: res.split(',')[1],
                mime: res.split(';')[0].split(':')[1]
            });
        };
        reader.readAsDataURL(file);
    };

    const handleEndImageSelect = (file: File) => {
        const reader = new FileReader();
        reader.onloadend = () => {
            const res = reader.result as string;
            setEndImage({
                base64: res,
                raw: res.split(',')[1],
                mime: res.split(';')[0].split(':')[1]
            });
        };
        reader.readAsDataURL(file);
    };

    const handleGenerate = async () => {
        if (!prompt && !startImage) {
            alert("Please provide a prompt or a starting image.");
            return;
        }

        try {
            /* Accessing pre-configured aistudio via window casting to avoid declaration conflicts with environment-provided types */
            const aistudio = (window as any).aistudio;
            const hasKey = await aistudio.hasSelectedApiKey();
            if (!hasKey) {
                await aistudio.openSelectKey();
                // Proceed assuming key selection was triggered/successful as per instructions
            }

            setIsGenerating(true);
            setVideoUrl(null);
            
            const resultUrl = await generateProductVideo({
                prompt: prompt || "A cinematic showcase of this product.",
                startImage: startImage ? { data: startImage.raw, mime: startImage.mime } : undefined,
                endImage: endImage ? { data: endImage.raw, mime: endImage.mime } : undefined,
                aspectRatio,
                resolution
            }, (msg) => setProgressMessage(msg));

            setVideoUrl(resultUrl);
        } catch (error: any) {
            console.error(error);
            if (error.message?.includes("entity was not found")) {
                alert("API Key error. Please re-select your key.");
                /* Accessing pre-configured aistudio via window casting to avoid declaration conflicts */
                await (window as any).aistudio.openSelectKey();
            } else {
                alert("Video generation failed: " + error.message);
            }
        } finally {
            setIsGenerating(false);
            setProgressMessage('');
        }
    };

    return (
        <div className="w-full max-w-6xl mx-auto space-y-8 animate-fade-in-up pb-20">
            {isGenerating && (
                <div className="fixed inset-0 z-[100] flex items-center justify-center bg-gray-950/95 backdrop-blur-md">
                    <div className="w-full max-w-2xl px-6 text-center space-y-8">
                        <div className="relative w-32 h-32 mx-auto">
                            <div className="absolute inset-0 border-t-4 border-sky-500 rounded-full animate-spin"></div>
                            <div className="absolute inset-4 border-r-4 border-purple-500 rounded-full animate-spin-slow"></div>
                            <div className="absolute inset-0 flex items-center justify-center">
                                <svg className="w-10 h-10 text-white animate-pulse" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 10l4.553-2.276A1 1 0 0121 8.618v6.764a1 1 0 01-1.447.894L15 14M5 18h8a2 2 0 002-2V8a2 2 0 00-2-2H5a2 2 0 00-2 2v8a2 2 0 002 2z" /></svg>
                            </div>
                        </div>
                        <div className="space-y-2">
                            <h2 className="text-2xl md:text-3xl font-bold text-white tracking-tight animate-pulse">
                                Cinematic Engine Rendering
                            </h2>
                            <p className="text-sky-400 font-mono text-lg font-medium">{`> ${progressMessage || "Processing..."}`}</p>
                            <p className="text-gray-500 text-sm mt-4 italic">High-quality video generation can take 2-4 minutes. Please stay on this page.</p>
                        </div>
                    </div>
                </div>
            )}

            <div className="grid grid-cols-1 lg:grid-cols-2 gap-8">
                {/* Configuration Panel */}
                <div className="bg-gray-900/80 backdrop-blur-xl border border-gray-700 rounded-2xl p-8 shadow-2xl h-fit">
                    <div className="flex justify-between items-center mb-6">
                        <h2 className="text-2xl font-bold text-white flex items-center gap-3">
                            <span className="bg-sky-500/20 text-sky-400 p-2 rounded-lg">
                                <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 10l4.553-2.276A1 1 0 0121 8.618v6.764a1 1 0 01-1.447.894L15 14M5 18h8a2 2 0 002-2V8a2 2 0 00-2-2H5a2 2 0 00-2 2v8a2 2 0 002 2z" /></svg>
                            </span>
                            Cinematic Director
                        </h2>
                    </div>

                    <div className="space-y-6">
                        <div>
                            <label className="text-xs font-bold text-sky-200 uppercase mb-2 block">1. Movement & Style Prompt</label>
                            <textarea
                                value={prompt}
                                onChange={(e) => setPrompt(e.target.value)}
                                className="w-full bg-gray-950/80 border border-gray-600 rounded-lg p-3 text-white focus:border-sky-500 outline-none placeholder-gray-500 resize-none h-32 text-sm"
                                placeholder="Describe the cinematic action... e.g., 'A slow tracking shot around a premium steel bottle with dramatic lighting and water droplets,' or 'The bag opening to reveal high-tech gadgets inside.'"
                            />
                        </div>

                        <div className="grid grid-cols-2 gap-4">
                            <div>
                                <label className="text-xs font-bold text-sky-200 uppercase mb-2 block">Start Frame (Optional)</label>
                                <DragDropZone 
                                    onFileSelect={handleStartImageSelect} 
                                    imagePreview={startImage?.base64} 
                                    heightClass="h-40" 
                                    label="Upload Start"
                                />
                            </div>
                            <div>
                                <label className="text-xs font-bold text-sky-200 uppercase mb-2 block">End Frame (Optional)</label>
                                <DragDropZone 
                                    onFileSelect={handleEndImageSelect} 
                                    imagePreview={endImage?.base64} 
                                    heightClass="h-40" 
                                    label="Upload End"
                                />
                            </div>
                        </div>

                        <div className="grid grid-cols-2 gap-4">
                            <div>
                                <label className="text-xs font-bold text-sky-200 uppercase mb-2 block">Aspect Ratio</label>
                                <select 
                                    value={aspectRatio} 
                                    onChange={(e) => setAspectRatio(e.target.value as any)}
                                    className="w-full bg-gray-950 border border-gray-600 rounded-lg p-3 text-white text-sm focus:border-sky-500 outline-none appearance-none"
                                >
                                    <option value="16:9">16:9 (Landscape)</option>
                                    <option value="9:16">9:16 (Portrait/Shorts)</option>
                                </select>
                            </div>
                            <div>
                                <label className="text-xs font-bold text-sky-200 uppercase mb-2 block">Resolution</label>
                                <select 
                                    value={resolution} 
                                    onChange={(e) => setResolution(e.target.value as any)}
                                    className="w-full bg-gray-950 border border-gray-600 rounded-lg p-3 text-white text-sm focus:border-sky-500 outline-none appearance-none"
                                >
                                    <option value="1080p">1080p (Cinema)</option>
                                    <option value="720p">720p (Speed)</option>
                                </select>
                            </div>
                        </div>

                        <div className="bg-amber-900/10 border border-amber-500/20 p-4 rounded-xl">
                            <p className="text-[10px] text-amber-200 leading-relaxed italic">
                                Note: This tool requires a paid API key from a project with billing enabled. 
                                <a href="https://ai.google.dev/gemini-api/docs/billing" target="_blank" rel="noopener noreferrer" className="ml-1 underline">Documentation</a>
                            </p>
                        </div>

                        <button
                            onClick={handleGenerate}
                            disabled={isGenerating || (!prompt && !startImage)}
                            className="w-full py-4 bg-gradient-to-r from-sky-600 to-blue-700 hover:from-sky-500 hover:to-blue-600 text-white font-bold rounded-xl shadow-lg transition-all disabled:opacity-50"
                        >
                            Generate Cinematic Video
                        </button>
                    </div>
                </div>

                {/* Display Panel */}
                <div className="bg-gray-900/80 backdrop-blur-xl border border-gray-700 rounded-2xl p-8 flex flex-col min-h-[500px]">
                    {!videoUrl ? (
                        <div className="flex-grow flex flex-col items-center justify-center text-center opacity-40 py-20">
                            <div className="w-24 h-24 bg-gray-800 rounded-full mx-auto mb-4 flex items-center justify-center">
                                <svg className="w-10 h-10 text-gray-500" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M14.752 11.168l-3.197-2.132A1 1 0 0010 9.87v4.263a1 1 0 001.555.832l3.197-2.132a1 1 0 000-1.664z" /><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M21 12a9 9 0 11-18 0 9 9 0 0118 0z" /></svg>
                            </div>
                            <p className="text-lg font-bold text-gray-300">Ready for Production</p>
                            <p className="text-sm text-gray-500 max-w-sm mt-2">Describe motion or upload frames to begin generating a cinematic lifestyle video for your product.</p>
                        </div>
                    ) : (
                        <div className="animate-fade-in space-y-6">
                            <div className="flex justify-between items-center">
                                <h3 className="text-xl font-bold text-white">Production Result</h3>
                                <a 
                                    href={videoUrl} 
                                    download="product-showcase.mp4"
                                    className="px-4 py-2 bg-gray-800 hover:bg-gray-700 text-white rounded-lg text-sm font-bold border border-gray-700 flex items-center gap-2"
                                >
                                    <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 16v1a3 3 0 003 3h10a3 3 0 003-3v-1m-4-4l-4 4m0 0l-4-4m4 4V4" /></svg>
                                    Download MP4
                                </a>
                            </div>
                            <div className="rounded-xl overflow-hidden shadow-2xl bg-black border border-gray-800 aspect-video md:aspect-auto">
                                <video 
                                    src={videoUrl} 
                                    controls 
                                    autoPlay 
                                    loop 
                                    className={`w-full max-h-[600px] ${aspectRatio === '9:16' ? 'object-contain h-full' : 'object-cover'}`}
                                />
                            </div>
                            <div className="bg-gray-800/50 p-4 rounded-xl border border-gray-700">
                                <h4 className="text-xs font-bold text-gray-400 uppercase mb-2">Creative Direction</h4>
                                <p className="text-sm text-gray-200 italic leading-relaxed">"{prompt || "Cinematic lifestyle showcase."}"</p>
                            </div>
                            <button 
                                onClick={() => setVideoUrl(null)}
                                className="w-full py-3 text-sm text-gray-400 hover:text-white transition-colors border border-gray-800 rounded-lg hover:bg-gray-800"
                            >
                                Generate Another Variation
                            </button>
                        </div>
                    )}
                </div>
            </div>
        </div>
    );
};

export default VideoStudio;
