
import React, { useState, useEffect, useCallback, useRef } from 'react';
import { StrategySession } from '../types';
// @ts-ignore
import html2canvas from 'html2canvas';

interface UrgencyCalculatorProps {
    sessions: StrategySession[];
}

interface LogisticsItem {
    id: string;
    name: string;
    productionDays: number;
    freightDays: number;
}

interface CustomHoliday {
    id: string;
    startDate: string;
    endDate: string;
    label: string;
}

interface TimelineResult {
    itemId: string;
    name: string;
    prodStart: Date;
    dispatch: Date;
    delivery: Date;
    productionDays: number; // Added for display
    isLate: boolean;
    bufferDays: number | null; // Null if no event date
    delayedDelivery: Date;
    delayedIsLate: boolean;
}

const UPCOMING_DATES = [
    { date: '2025-01-27', label: 'Australia Day (Observed)', type: 'holiday' },
    { date: '2025-04-18', label: 'Good Friday', type: 'holiday' },
    { date: '2025-04-21', label: 'Easter Monday', type: 'holiday' },
    { date: '2025-04-25', label: 'Anzac Day', type: 'holiday' },
    { date: '2025-06-09', label: 'King\'s Birthday (National except QLD/WA)', type: 'holiday' },
    { date: '2025-10-06', label: 'Labour Day (NSW) / King\'s Birthday (QLD)', type: 'holiday' },
    { date: '2025-12-25', label: 'Christmas Day', type: 'holiday' },
    { date: '2025-12-26', label: 'Boxing Day', type: 'holiday' },
    { date: 'April 2025', label: 'School Holidays (Term 1 Break)', type: 'school' },
    { date: 'July 2025', label: 'School Holidays (Term 2 Break)', type: 'school' },
    { date: 'Sep/Oct 2025', label: 'School Holidays (Term 3 Break)', type: 'school' },
    { date: 'Dec/Jan 2025', label: 'School Holidays (Summer)', type: 'school' },
];

const generateId = () => `id_${Date.now()}_${Math.random().toString(36).substring(2, 9)}`;

// Added missing React imports: React, useState, useEffect, useCallback, and useRef.
const UrgencyCalculator: React.FC<UrgencyCalculatorProps> = ({ sessions }) => {
    const [selectedSessionId, setSelectedSessionId] = useState<string>(sessions?.[0]?.id || '');
    const getTodayString = () => new Date().toISOString().split('T')[0];
    
    const [startDate, setStartDate] = useState<string>(getTodayString());
    const [eventDate, setEventDate] = useState<string>('');
    
    // Multiple Products State
    const [items, setItems] = useState<LogisticsItem[]>([
        { id: 'item_1', name: 'Main Item', productionDays: 10, freightDays: 3 }
    ]);

    // Multiple Holidays State
    const [customHolidays, setCustomHolidays] = useState<CustomHoliday[]>([]);
    
    // Inputs for adding new holiday
    const [newHolStartDate, setNewHolStartDate] = useState('');
    const [newHolEndDate, setNewHolEndDate] = useState('');
    const [newHolLabel, setNewHolLabel] = useState('Public Holiday');

    const [snippet, setSnippet] = useState<string>('');
    
    // Calculated State
    const [timelineData, setTimelineData] = useState<{
        start: Date;
        event: Date | null;
        results: TimelineResult[];
    } | null>(null);

    // Refs for downloading
    const visualContainerRef = useRef<HTMLDivElement>(null);

    // Get Logo from LocalStorage (if set in other tabs)
    const [logo, setLogo] = useState<string | null>(null);
    useEffect(() => {
        const savedLogo = localStorage.getItem('lumina_logo');
        if(savedLogo) setLogo(savedLogo);
    }, []);

    // Sync active session
    useEffect(() => {
        if (!selectedSessionId && sessions.length > 0) {
            setSelectedSessionId(sessions[0].id);
        }
    }, [sessions, selectedSessionId]);

    const activeSession = sessions.find(s => s.id === selectedSessionId);

    // --- LOGIC HELPERS ---

    // Safe Date Picker Trigger
    const showPickerSafe = (e: React.MouseEvent<HTMLInputElement>) => {
        try {
            if ('showPicker' in e.currentTarget) {
                e.currentTarget.showPicker();
            }
        } catch (err) {
            console.warn("Date picker not supported programmatically", err);
        }
    };

    const addBusinessDays = useCallback((date: Date, days: number): Date => {
        let result = new Date(date);
        let count = 0;
        let safety = 0; 
        
        while (count < days && safety < 365) {
            result.setDate(result.getDate() + 1);
            const day = result.getDay();
            const isWeekend = day === 0 || day === 6; 
            
            // Generate comparison string YYYY-MM-DD
            const y = result.getFullYear();
            const m = String(result.getMonth() + 1).padStart(2, '0');
            const d = String(result.getDate()).padStart(2, '0');
            const dateStr = `${y}-${m}-${d}`;

            // Check Holidays
            let isHoliday = false;

            // Check Static List
            if (UPCOMING_DATES.some(h => h.type === 'holiday' && h.date === dateStr)) isHoliday = true;

            // Check Custom Holidays (Ranges) - String Comparison is safer for dates
            if (!isHoliday && customHolidays.length > 0) {
                for (const hol of customHolidays) {
                    if (dateStr >= hol.startDate && dateStr <= hol.endDate) {
                        isHoliday = true;
                        break;
                    }
                }
            }

            if (!isWeekend && !isHoliday) {
                count++;
            }
            safety++;
        }
        return result;
    }, [customHolidays]);

    const formatDate = (date: Date): string => {
        if (!date || isNaN(date.getTime())) return "Invalid Date";
        return date.toLocaleDateString('en-AU', { day: 'numeric', month: 'short' });
    };

    // Calculation Effect
    useEffect(() => {
        const calculateTimeline = () => {
            // Use selected Start Date instead of Today
            const startAnchor = startDate ? new Date(startDate) : new Date();
            // If eventDate is empty, treat as null (open-ended timeline)
            const evt = eventDate ? new Date(eventDate) : null;
            
            const results: TimelineResult[] = items.map(item => {
                // SCENARIO 1: APPROVED ON START DATE
                const prodStart = addBusinessDays(startAnchor, 1); // Start next business day after approval
                const dispatch = addBusinessDays(prodStart, item.productionDays || 1);
                const delivery = addBusinessDays(dispatch, item.freightDays || 1);

                // SCENARIO 2: DELAYED 48HRS
                const delayedAnchor = new Date(startAnchor);
                delayedAnchor.setDate(delayedAnchor.getDate() + 2); 
                const prodStartDelayed = addBusinessDays(delayedAnchor, 1);
                const dispatchDelayed = addBusinessDays(prodStartDelayed, item.productionDays || 1);
                const deliveryDelayed = addBusinessDays(dispatchDelayed, item.freightDays || 1);

                // Buffer
                let bufferDays: number | null = null;
                let isLate = false;
                let delayedIsLate = false;

                if (evt && !isNaN(evt.getTime())) {
                    const diffTime = evt.getTime() - delivery.getTime();
                    bufferDays = Math.ceil(diffTime / (1000 * 60 * 60 * 24));
                    isLate = delivery > evt;
                    delayedIsLate = deliveryDelayed > evt;
                }

                return {
                    itemId: item.id,
                    name: item.name || 'Unnamed Item',
                    prodStart: prodStart,
                    dispatch: dispatch,
                    delivery: delivery,
                    productionDays: item.productionDays,
                    isLate,
                    bufferDays,
                    delayedDelivery: deliveryDelayed,
                    delayedIsLate
                };
            });

            setTimelineData({
                start: startAnchor,
                event: evt && !isNaN(evt.getTime()) ? evt : null,
                results
            });

            // Generate Snippet
            const clientName = activeSession?.inputs.contactName || "Client";
            const evtString = (evt && !isNaN(evt.getTime())) ? formatDate(evt) : "Target Date (TBD)";
            const startString = formatDate(startAnchor);
            
            let snippetText = `Subject: Production Verification / Timeline 📅\n\nHi ${clientName},\n\nBased on Proof Approval/Payment on **${startString}**, here is the verification breakdown.\n\n**TIMELINE VERIFICATION:**\n`;

            results.forEach(res => {
                let statusIcon = "🔵";
                let statusText = "SCHEDULED";
                
                if (res.bufferDays !== null) {
                    statusIcon = res.isLate ? "🔴" : res.bufferDays <= 2 ? "🟠" : "🟢";
                    statusText = res.isLate ? `TOO LATE (Est: ${formatDate(res.delivery)})` : res.bufferDays <= 2 ? "TIGHT" : "SAFE";
                }
                
                snippetText += `\n**${res.name.toUpperCase()}**\n`;
                snippetText += `• Schedule: ${formatDate(res.prodStart)} (Start) → ${formatDate(res.dispatch)} (Dispatch) → ${formatDate(res.delivery)} (Arrival)\n`;
                snippetText += `• Status: ${statusIcon} ${statusText} ${res.bufferDays !== null && !res.isLate ? `(${Math.abs(res.bufferDays)} day buffer)` : ''}\n`;
                
                if (res.delayedIsLate && !res.isLate) {
                    snippetText += `⚠️ WARNING: A 48hr delay in approval pushes delivery to ${formatDate(res.delayedDelivery)}, missing the event.\n`;
                }
            });

            const holidaysIncluded = customHolidays.length > 0 ? `Includes ${customHolidays.length} blockout period(s).` : "";
            snippetText += `\n*Note: Timelines exclude weekends and public holidays. ${holidaysIncluded} Freight dates are estimates only and outside our control.*`;

            setSnippet(snippetText);
        };

        calculateTimeline();
    }, [activeSession, eventDate, startDate, items, customHolidays, addBusinessDays]);

    // --- ACTIONS ---

    const handleAddItem = () => {
        setItems(prev => [...prev, { id: generateId(), name: 'New Item', productionDays: 10, freightDays: 3 }]);
    };

    const handleRemoveItem = (id: string) => {
        if (items.length > 1) setItems(prev => prev.filter(i => i.id !== id));
    };

    const handleUpdateItem = (id: string, field: keyof LogisticsItem, value: any) => {
        setItems(prev => prev.map(i => i.id === id ? { ...i, [field]: value } : i));
    };

    const handleAddHoliday = () => {
        if (!newHolStartDate || !newHolEndDate) return;
        
        // Basic validation (String comparison works for YYYY-MM-DD)
        if (newHolEndDate < newHolStartDate) {
            alert("End date cannot be before start date.");
            return;
        }

        const newHoliday = {
            id: generateId(),
            startDate: newHolStartDate,
            endDate: newHolEndDate,
            label: newHolLabel || 'Holiday'
        };

        setCustomHolidays(prev => [...prev, newHoliday]);
        
        // Reset Inputs
        setNewHolStartDate('');
        setNewHolEndDate('');
        setNewHolLabel('Public Holiday');
    };

    const handleRemoveHoliday = (id: string) => {
        setCustomHolidays(prev => prev.filter(h => h.id !== id));
    };

    const handleDownloadImage = async () => {
        if (!visualContainerRef.current) return;
        
        try {
            // Use specific options to help with text positioning during render
            const canvas = await html2canvas(visualContainerRef.current, {
                scale: 2, 
                backgroundColor: '#111827', 
                useCORS: true,
                onclone: (clonedDoc) => {
                    // Force display block on anything that might be hidden by scroll
                }
            });
            
            const link = document.createElement('a');
            link.download = `ProductionVerification_${activeSession?.inputs.companyName || 'Client'}_${new Date().toISOString().split('T')[0]}.png`;
            link.href = canvas.toDataURL('image/png');
            link.click();
        } catch (error) {
            console.error("Failed to generate image:", error);
            alert("Could not generate image download.");
        }
    };

    // --- VISUAL RENDERER ---
    const renderTimelineVisual = () => {
        if (!timelineData) return null;

        const startMs = timelineData.start.getTime();
        
        // Determine max date for scale
        // Default to Event Date if exists, otherwise max delivery + padding
        let maxMs = timelineData.event ? timelineData.event.getTime() : startMs + (1000 * 60 * 60 * 24 * 14); // Min 2 weeks
        
        timelineData.results.forEach(r => {
            if (r.delivery.getTime() > maxMs) maxMs = r.delivery.getTime();
            if (r.delayedDelivery.getTime() > maxMs) maxMs = r.delayedDelivery.getTime();
        });
        
        // Add padding (at least 7 days) to ensure last date isn't on the edge
        const endMs = maxMs + (1000 * 60 * 60 * 24 * 7); 
        const totalDuration = Math.max(1, endMs - startMs);

        const getPos = (d: Date) => Math.max(0, ((d.getTime() - startMs) / totalDuration) * 100);
        const getWidth = (start: Date, end: Date) => Math.max(0.2, ((end.getTime() - start.getTime()) / totalDuration) * 100);

        const eventPos = timelineData.event ? getPos(timelineData.event) : null;

        // Determine Overall Urgency Status
        // Only if event date is set
        let statusColorClass = "border-gray-700 bg-gray-900";
        let statusTextClass = "text-gray-400";
        let statusLabel = "Timeline Analysis";
        let glowClass = "";

        if (timelineData.event) {
            const isAnyLate = timelineData.results.some(r => r.isLate);
            const isAnyTight = timelineData.results.some(r => !r.isLate && r.bufferDays !== null && r.bufferDays <= 2);
            
            if (isAnyLate) {
                statusColorClass = "border-red-500 bg-red-950/30";
                statusTextClass = "text-red-400";
                statusLabel = "CRITICAL WARNING: DEADLINE MISSED";
                glowClass = "shadow-[0_0_30px_rgba(239,68,68,0.3)]";
            } else if (isAnyTight) {
                statusColorClass = "border-amber-500 bg-amber-950/30";
                statusTextClass = "text-amber-400";
                statusLabel = "URGENT ACTION REQUIRED";
                glowClass = "shadow-[0_0_30px_rgba(245,158,11,0.3)]";
            } else {
                statusColorClass = "border-emerald-600 bg-emerald-950/20";
                statusTextClass = "text-emerald-400";
                statusLabel = "ON TRACK";
            }
        } else {
            statusLabel = "PRODUCTION ESTIMATE (NO DEADLINE SET)";
        }

        // GENERATE DATE AXIS TICKS
        const ticks: Date[] = [];
        // Dynamic Interval based on duration (approx 8-10 ticks max)
        const durationDays = totalDuration / (1000 * 60 * 60 * 24);
        let intervalDays = 2;
        if (durationDays > 120) intervalDays = 14;
        else if (durationDays > 60) intervalDays = 7;
        else if (durationDays > 30) intervalDays = 4;
        
        let currTick = new Date(startMs);
        // Start tick from the Sunday prior to start date to align grid better
        currTick.setDate(currTick.getDate() - currTick.getDay()); 
        
        while (currTick.getTime() <= endMs) {
            if (currTick.getTime() >= startMs) ticks.push(new Date(currTick));
            currTick.setDate(currTick.getDate() + intervalDays);
        }

        return (
            <div className="mb-8">
                <div className="flex justify-between items-center mb-4">
                    <h3 className="text-xl font-bold text-white">Visual Export</h3>
                    <button 
                        onClick={handleDownloadImage}
                        className="flex items-center gap-2 px-4 py-2 bg-gray-800 hover:bg-gray-700 text-white rounded-xl text-sm font-bold transition-colors border border-gray-600"
                    >
                        <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 16v1a3 3 0 003 3h10a3 3 0 003-3v-1m-4-4l-4 4m0 0l-4-4m4 4V4" /></svg>
                        Download Image
                    </button>
                </div>

                <div 
                    ref={visualContainerRef}
                    className={`border-2 rounded-2xl p-8 relative overflow-hidden transition-all duration-500 ${statusColorClass} ${glowClass}`}
                >
                    {/* Header Row with Logo */}
                    <div className="flex justify-between items-start mb-8 relative z-10">
                        <div>
                            <div className={`text-sm font-black uppercase tracking-widest mb-1 ${statusTextClass}`}>
                                {statusLabel}
                            </div>
                            <h3 className="text-2xl font-bold text-white flex items-center gap-2">
                                <span className="text-2xl">📊</span> Production Slot Verification
                            </h3>
                            <div className="flex gap-6 mt-3">
                                <div>
                                    <div className="text-[10px] text-gray-500 uppercase font-bold mb-0.5">Start / Approval</div>
                                    <div className="text-lg font-mono font-bold text-white leading-none">{formatDate(timelineData.start)}</div>
                                </div>
                                <div>
                                    <div className="text-[10px] text-gray-500 uppercase font-bold mb-0.5">Target Event</div>
                                    <div className={`text-lg font-mono font-bold leading-none ${timelineData.event ? 'text-white' : 'text-gray-600 italic'}`}>
                                        {timelineData.event ? formatDate(timelineData.event) : "None Set"}
                                    </div>
                                </div>
                            </div>
                        </div>
                        
                        {/* Logo Placement */}
                        <div className="flex flex-col items-end">
                            {logo ? (
                                <img src={logo} alt="Logo" className="h-12 object-contain mb-1" />
                            ) : (
                                <div className="flex items-center gap-2 mb-1">
                                    <div className="text-right">
                                        <div className="text-white font-bold text-lg leading-none">Promotion</div>
                                        <div className="text-white font-light text-lg leading-none">Products</div>
                                    </div>
                                    <div className="h-10 w-10 border-2 border-white rounded-full flex items-center justify-center">
                                        <span className="text-white font-bold text-xs">PP</span>
                                    </div>
                                </div>
                            )}
                            <div className="text-[10px] text-gray-500 uppercase tracking-widest">Timelines</div>
                        </div>
                    </div>

                    <div className="relative w-full bg-gray-950/80 rounded-xl border border-gray-800 mb-2 p-6 min-h-[300px] pt-16 overflow-hidden">
                        
                        {/* BACKGROUND GRID (Subtle Lines for each Tick) */}
                        <div className="absolute inset-0 pointer-events-none z-0">
                            {ticks.map((t, i) => (
                                <div 
                                    key={`grid-${i}`}
                                    className="absolute top-0 bottom-0 border-l border-gray-800/50"
                                    style={{ left: `${getPos(t)}%` }}
                                ></div>
                            ))}
                        </div>

                        {/* DATE AXIS TIMELINE (Layer 50) */}
                        <div className="absolute top-10 left-0 right-0 h-6 border-b border-gray-600 mx-6 z-50">
                            {ticks.map((t, i) => (
                                <div 
                                    key={i} 
                                    className="absolute bottom-0 flex flex-col items-center transform -translate-x-1/2" 
                                    style={{ left: `${getPos(t)}%` }}
                                >
                                    <div className="h-1.5 w-px bg-gray-400 mb-1"></div>
                                    <span className="text-[9px] text-gray-400 font-mono font-bold tracking-tight">
                                        {t.toLocaleDateString('en-AU', { day: 'numeric', month: 'short' })}
                                    </span>
                                </div>
                            ))}
                        </div>

                        {/* VERTICAL APPROVAL MARKER (High Visibility) */}
                        <div 
                            className="absolute top-0 bottom-0 border-l-2 border-sky-500 z-[60] flex flex-col justify-start items-center transition-all duration-500"
                            style={{ left: '0%' }}
                        >
                            {/* Rotated Label */}
                            <div className="absolute top-20 -left-3 origin-bottom-left -rotate-90 whitespace-nowrap bg-sky-600 text-white text-[10px] font-bold px-3 py-1 rounded-t shadow-lg border border-sky-400">
                                ✅ PROOF APPROVED
                            </div>
                            <div className="w-full flex-grow bg-sky-500/5"></div>
                        </div>

                        {/* Event Line Marker (Only if event set) */}
                        {eventPos !== null && (
                            <div 
                                className="absolute top-0 bottom-0 border-l-2 border-dashed border-white/60 z-20 flex flex-col justify-between items-center py-2 transition-all duration-500 pointer-events-none"
                                style={{ left: `${Math.min(100, eventPos)}%` }}
                            >
                                <div className="relative w-0 h-0">
                                    <span 
                                        className="absolute -top-14 left-0 -translate-x-1/2 text-[10px] bg-white text-black font-bold px-2 py-0.5 rounded border border-gray-300 whitespace-nowrap shadow-lg z-30"
                                    >
                                        🏁 Event
                                    </span>
                                </div>
                                <div className="w-full flex-grow bg-white/5"></div>
                            </div>
                        )}

                        {/* HOLIDAY BLOCKOUT ZONES */}
                        {customHolidays.map(hol => {
                            const hStart = new Date(hol.startDate);
                            const hEnd = new Date(hol.endDate);
                            hEnd.setHours(23, 59, 59);
                            
                            if (hEnd.getTime() < startMs || hStart.getTime() > endMs) return null;

                            const drawStart = new Date(Math.max(startMs, hStart.getTime()));
                            const drawEnd = new Date(Math.min(endMs, hEnd.getTime()));
                            
                            const left = getPos(drawStart);
                            const width = getWidth(drawStart, drawEnd);

                            return (
                                <div 
                                    key={hol.id}
                                    className="absolute top-0 bottom-0 z-30 flex flex-col items-center justify-start overflow-visible pointer-events-none"
                                    style={{ left: `${left}%`, width: `${width}%` }}
                                >
                                    {/* Striped Pattern Overlay */}
                                    <div className="absolute top-16 bottom-0 w-full border-l border-r border-red-500/30" 
                                         style={{ 
                                             backgroundImage: 'repeating-linear-gradient(45deg, rgba(220, 38, 38, 0.15), rgba(220, 38, 38, 0.15) 10px, rgba(0,0,0,0.3) 10px, rgba(0,0,0,0.3) 20px)',
                                             backgroundColor: 'rgba(0,0,0,0.2)'
                                         }}>
                                    </div>

                                    {/* Label */}
                                    <div className="absolute top-2 w-full flex justify-center">
                                        <span className="text-[9px] text-white font-bold uppercase whitespace-nowrap bg-red-900/90 border border-red-500 px-2 py-0.5 rounded shadow-lg z-40">
                                            {hol.label}
                                        </span>
                                    </div>
                                </div>
                            )
                        })}

                        {/* Timeline Rows (Layer 10) */}
                        <div className="flex flex-col gap-16 relative z-10 mt-14">
                            {timelineData.results.map((res) => {
                                const prodL = getPos(res.prodStart);
                                const prodW = getWidth(res.prodStart, res.dispatch);
                                const freightL = getPos(res.dispatch);
                                const freightW = getWidth(res.dispatch, res.delivery);
                                
                                // Buffer or Late logic only if event exists
                                const hasEvent = timelineData.event !== null;
                                const isSafe = !res.isLate;
                                const bufferW = hasEvent && isSafe ? getWidth(res.delivery, timelineData.event!) : 0;
                                const lateW = hasEvent && !isSafe ? getWidth(timelineData.event!, res.delivery) : 0;

                                return (
                                    <div key={res.itemId} className="relative h-12 w-full group">
                                        {/* Name Label */}
                                        <div className="absolute -top-10 left-0 z-40 flex items-center">
                                            <div className="bg-gray-800 border border-gray-600 text-white font-bold uppercase text-[12px] px-3 py-1.5 rounded-md shadow-lg mr-3 tracking-wide">
                                                {res.name}
                                            </div>
                                            
                                            {hasEvent ? (
                                                res.isLate ? (
                                                    <span className="bg-red-950 border border-red-500 text-red-400 px-2 py-1 rounded text-[10px] font-bold shadow-md">
                                                        MISS: Arrives {formatDate(res.delivery)}
                                                    </span>
                                                ) : res.bufferDays !== null && res.bufferDays <= 2 ? (
                                                    <span className="bg-amber-950 border border-amber-500 text-amber-400 px-2 py-1 rounded text-[10px] font-bold shadow-md">
                                                        TIGHT ({res.bufferDays}d)
                                                    </span>
                                                ) : (
                                                    <span className="bg-green-950 border border-green-500 text-green-400 px-2 py-1 rounded text-[10px] font-bold shadow-md">
                                                        SAFE (+{res.bufferDays}d)
                                                    </span>
                                                )
                                            ) : (
                                                <span className="bg-gray-800 border border-gray-600 text-gray-400 px-2 py-1 rounded text-[10px] font-bold shadow-md">
                                                    Arrival: {formatDate(res.delivery)}
                                                </span>
                                            )}
                                        </div>
                                        
                                        {/* Production Bar */}
                                        <div 
                                            className="absolute h-full top-0 bg-blue-600 rounded-l-md border border-blue-400/50 flex items-center justify-center overflow-hidden transition-all duration-500 shadow-lg z-10"
                                            style={{ left: `${prodL}%`, width: `${prodW}%` }}
                                            title={`Production: ${formatDate(res.prodStart)} - ${formatDate(res.dispatch)}`}
                                        >
                                            {prodW > 5 && (
                                                <div className="flex flex-col items-center leading-none">
                                                    <span className="text-[10px] font-black text-white/90 drop-shadow-md whitespace-nowrap">PRODUCTION</span>
                                                    <span className="text-[9px] font-bold text-white/70">{res.productionDays} Days</span>
                                                </div>
                                            )}
                                        </div>

                                        {/* Freight Bar */}
                                        <div 
                                            className="absolute h-full top-0 rounded-r-md flex items-center justify-center overflow-hidden bg-amber-500 border border-amber-300/50 transition-all duration-500 shadow-lg z-10"
                                            style={{ left: `${freightL}%`, width: `${freightW}%` }}
                                            title={`Freight: ${formatDate(res.dispatch)} - ${formatDate(res.delivery)}`}
                                        >
                                            {freightW > 5 && <span className="text-[9px] font-black text-amber-950/80">SHIP</span>}
                                        </div>

                                        {/* Buffer or Late (Only if Event Set) */}
                                        {hasEvent && (
                                            isSafe ? (
                                                <div 
                                                    className="absolute h-3 top-4 bg-green-500/20 rounded-r-full transition-all duration-500 border-t border-b border-r border-green-500/30"
                                                    style={{ left: `${freightL + freightW}%`, width: `${bufferW}%` }}
                                                ></div>
                                            ) : (
                                                <div 
                                                    className="absolute h-full top-0 bg-red-900/40 pattern-diagonal-lines border-l-2 border-red-500 transition-all duration-500 z-0"
                                                    style={{ left: `${eventPos}%`, width: `${lateW}%` }}
                                                ></div>
                                            )
                                        )}
                                    </div>
                                );
                            })}
                        </div>
                    </div>
                    
                    {/* Legend */}
                    <div className="mt-8 pt-4 border-t border-gray-800 flex gap-6 text-[10px] uppercase font-bold text-gray-500 justify-center flex-wrap">
                        <div className="flex items-center gap-2"><div className="w-4 h-4 bg-sky-600 border border-sky-400 rounded-sm"></div> Proof Approved</div>
                        <div className="flex items-center gap-2"><div className="w-4 h-4 bg-blue-600 border border-blue-400 rounded-sm"></div> Production</div>
                        <div className="flex items-center gap-2"><div className="w-4 h-4 bg-amber-500 border border-amber-300 rounded-sm"></div> Freight</div>
                        {timelineData.event && (
                            <>
                                <div className="flex items-center gap-2"><div className="w-4 h-4 bg-green-900/50 border border-green-500/50 rounded-full"></div> Buffer</div>
                                <div className="flex items-center gap-2"><div className="w-4 h-4 bg-red-900/50 border border-red-500 rounded-sm"></div> Late Zone</div>
                            </>
                        )}
                        <div className="flex items-center gap-2"><div className="w-4 h-4 bg-black border border-red-500/50 rounded-sm" style={{backgroundImage: 'repeating-linear-gradient(45deg, red 0, red 1px, transparent 1px, transparent 2px)'}}></div> Blockout</div>
                    </div>

                    {/* Warning Footer */}
                    <div className="mt-6 bg-amber-900/20 border border-amber-500/30 rounded-xl p-4 flex items-start gap-3">
                        <span className="text-xl">⚠️</span>
                        <div>
                            <h4 className="text-[11px] font-bold text-amber-400 uppercase mb-1">Logistics Disclaimer</h4>
                            <p className="text-[10px] text-amber-200 leading-relaxed max-w-2xl">
                                Freight times are estimates only based on standard courier windows. We cannot control third-party delays, weather events, or customs holds. 
                                Please allow extra buffer time for critical event dates.
                            </p>
                        </div>
                    </div>
                </div>
            </div>
        );
    };

    return (
        <div className="w-full max-w-7xl mx-auto space-y-8 animate-fade-in-up pb-12">
            
            {/* Header */}
            <div className="bg-amber-950/30 border border-amber-500/30 rounded-2xl p-8 flex flex-col md:flex-row justify-between items-start md:items-center relative overflow-hidden">
                <div className="absolute top-0 right-0 w-64 h-64 bg-amber-500/10 rounded-full blur-3xl -mr-16 -mt-16 pointer-events-none"></div>
                <div className="relative z-10">
                    <h2 className="text-3xl font-bold text-white mb-2 flex items-center gap-3">
                        <span className="text-4xl">⏱️</span>
                        Timeline & Critical Path
                    </h2>
                    <p className="text-amber-200/70 text-lg font-light">
                        Calculate multi-product deadlines and identify logistics bottlenecks.
                    </p>
                </div>
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
                
                {/* LEFT COLUMN (2/3): TOOLS */}
                <div className="lg:col-span-2 space-y-8">
                    
                    {/* TOP CONTROLS */}
                    <div className="bg-gray-900 border border-gray-700 rounded-xl p-6 flex flex-col gap-6">
                        <div className="w-full">
                            <label className="text-xs font-bold text-gray-400 uppercase block mb-2">Select Client Strategy</label>
                            <div className="relative">
                                <select 
                                    value={selectedSessionId} 
                                    onChange={(e) => setSelectedSessionId(e.target.value)}
                                    className="w-full bg-gray-950 border border-gray-600 rounded-lg p-3 text-white focus:border-amber-500 outline-none appearance-none cursor-pointer"
                                >
                                    {sessions && sessions.length > 0 ? (
                                        sessions.map(s => (
                                            <option key={s.id} value={s.id}>{s.name} - {s.inputs.companyName || 'Unknown Client'}</option>
                                        ))
                                    ) : (
                                        <option value="">No Active Sessions</option>
                                    )}
                                </select>
                            </div>
                        </div>
                        
                        <div className="flex flex-col md:flex-row gap-6">
                            <div className="flex-grow">
                                <label className="text-xs font-bold text-sky-400 uppercase block mb-2">Proof Approval / Start Date 🏁</label>
                                <input 
                                    type="date" 
                                    value={startDate}
                                    onChange={(e) => setStartDate(e.target.value)}
                                    onClick={showPickerSafe}
                                    className="w-full bg-gray-950 border border-sky-500/50 rounded-lg p-3 text-white focus:border-sky-500 outline-none cursor-pointer"
                                />
                            </div>
                            <div className="flex-grow">
                                <label className="text-xs font-bold text-amber-400 uppercase block mb-2">Event / In-Hands Date (Optional) 📅</label>
                                <input 
                                    type="date" 
                                    value={eventDate}
                                    min={startDate || getTodayString()}
                                    onChange={(e) => setEventDate(e.target.value)}
                                    onClick={showPickerSafe}
                                    className="w-full bg-gray-950 border border-amber-500/50 rounded-lg p-3 text-white focus:border-amber-500 outline-none cursor-pointer placeholder-gray-600"
                                    placeholder="Leave blank if flexible"
                                />
                            </div>
                        </div>
                    </div>

                    {/* PRODUCT LOGISTICS MANAGER */}
                    <div className="bg-gray-900 border border-gray-700 rounded-xl p-6">
                        <div className="flex justify-between items-center mb-4 border-b border-gray-800 pb-2">
                            <label className="text-xs font-bold text-amber-500 uppercase">Product Logistics</label>
                            <button onClick={handleAddItem} className="text-xs bg-gray-800 hover:bg-gray-700 text-white px-2 py-1 rounded flex items-center gap-1 transition-colors">
                                + Add Item
                            </button>
                        </div>
                        
                        <div className="space-y-3">
                            <div className="grid grid-cols-12 gap-2 text-[10px] font-bold text-gray-500 uppercase px-2">
                                <div className="col-span-5">Item Name</div>
                                <div className="col-span-3">Prod Days</div>
                                <div className="col-span-3">Freight Days</div>
                                <div className="col-span-1"></div>
                            </div>
                            {items.map((item) => (
                                <div key={item.id} className="grid grid-cols-12 gap-2 items-center bg-gray-950/50 p-2 rounded-lg border border-gray-800">
                                    <div className="col-span-5">
                                        <input 
                                            type="text" 
                                            value={item.name} 
                                            onChange={e => handleUpdateItem(item.id, 'name', e.target.value)}
                                            className="w-full bg-transparent text-white text-sm outline-none border-b border-transparent focus:border-amber-500"
                                            placeholder="Item Name"
                                        />
                                    </div>
                                    <div className="col-span-3">
                                        <input 
                                            type="number" 
                                            min="1"
                                            value={item.productionDays} 
                                            onChange={e => handleUpdateItem(item.id, 'productionDays', parseInt(e.target.value)||1)}
                                            className="w-full bg-gray-900 border border-gray-700 rounded px-2 py-1 text-white text-xs outline-none focus:border-amber-500 text-center"
                                        />
                                    </div>
                                    <div className="col-span-3">
                                        <input 
                                            type="number" 
                                            min="1"
                                            value={item.freightDays} 
                                            onChange={e => handleUpdateItem(item.id, 'freightDays', parseInt(e.target.value)||1)}
                                            className="w-full bg-gray-900 border border-gray-700 rounded px-2 py-1 text-white text-xs outline-none focus:border-amber-500 text-center"
                                        />
                                    </div>
                                    <div className="col-span-1 flex justify-end">
                                        {items.length > 1 && (
                                            <button onClick={() => handleRemoveItem(item.id)} className="text-gray-500 hover:text-red-400">
                                                &times;
                                            </button>
                                        )}
                                    </div>
                                </div>
                            ))}
                        </div>
                    </div>

                    {/* BLOCKOUT DATES MANAGER */}
                    <div className="bg-gray-900 border border-gray-700 rounded-xl p-6">
                        <label className="text-xs font-bold text-gray-400 uppercase block mb-4 border-b border-gray-800 pb-2">Custom Blockout Dates (Holidays/Closures)</label>
                        
                        <div className="flex flex-col md:flex-row gap-3 mb-4 items-end">
                            <div className="flex-grow">
                                <label className="text-[10px] text-gray-500 block mb-1">Start Date</label>
                                <input 
                                    type="date" 
                                    value={newHolStartDate}
                                    min={getTodayString()}
                                    onChange={(e) => setNewHolStartDate(e.target.value)}
                                    onClick={showPickerSafe}
                                    className="w-full bg-gray-950 border border-gray-600 rounded-lg p-2 text-white text-xs outline-none cursor-pointer"
                                />
                            </div>
                            <div className="flex-grow">
                                <label className="text-[10px] text-gray-500 block mb-1">End Date</label>
                                <input 
                                    type="date" 
                                    value={newHolEndDate}
                                    min={newHolStartDate || getTodayString()}
                                    onChange={(e) => setNewHolEndDate(e.target.value)}
                                    onClick={showPickerSafe}
                                    className="w-full bg-gray-950 border border-gray-600 rounded-lg p-2 text-white text-xs outline-none cursor-pointer"
                                />
                            </div>
                            <div className="flex-grow">
                                <label className="text-[10px] text-gray-500 block mb-1">Label</label>
                                <input 
                                    type="text" 
                                    value={newHolLabel}
                                    onChange={(e) => setNewHolLabel(e.target.value)}
                                    placeholder="e.g. Factory Closure"
                                    className="w-full bg-gray-950 border border-gray-600 rounded-lg p-2 text-white text-xs outline-none"
                                />
                            </div>
                            <button 
                                type="button"
                                onClick={handleAddHoliday}
                                disabled={!newHolStartDate || !newHolEndDate}
                                className="bg-gray-800 hover:bg-gray-700 text-white text-xs font-bold px-4 py-2.5 rounded-lg disabled:opacity-50 transition-colors"
                            >
                                Add Range
                            </button>
                        </div>

                        {customHolidays.length > 0 && (
                            <div className="flex flex-wrap gap-2">
                                {customHolidays.map(hol => (
                                    <div key={hol.id} className="bg-red-900/20 border border-red-500/30 rounded-lg px-3 py-1 flex items-center gap-2">
                                        <div className="text-[10px] text-red-200">
                                            <span className="font-bold">{hol.label}</span>: {hol.startDate} to {hol.endDate}
                                        </div>
                                        <button onClick={() => handleRemoveHoliday(hol.id)} className="text-red-400 hover:text-white font-bold text-xs">&times;</button>
                                    </div>
                                ))}
                            </div>
                        )}
                        {customHolidays.length === 0 && <p className="text-[10px] text-gray-600 italic">No custom blockout dates added.</p>}
                    </div>

                    {/* VISUAL COMPONENT INSERTED HERE */}
                    {renderTimelineVisual()}

                    {/* Result Snippet */}
                    <div className="bg-gray-900 border border-gray-800 rounded-2xl p-8 shadow-2xl relative">
                        <div className="flex justify-between items-center mb-6">
                            <h3 className="text-xl font-bold text-white">The "Traffic Light" Text Visual</h3>
                            <button 
                                onClick={() => { navigator.clipboard.writeText(snippet); alert("Copied to clipboard!"); }}
                                className="bg-amber-600 hover:bg-amber-500 text-white font-bold py-2 px-6 rounded-xl shadow-lg transition-transform transform hover:-translate-y-0.5 flex items-center gap-2"
                            >
                                <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M8 5H6a2 2 0 00-2 2v12a2 2 0 002 2h10a2 2 0 002-2v-1M8 5a2 2 0 002 2h2a2 2 0 002-2M8 5a2 2 0 012-2h2a2 2 0 012 2m0 0h2a2 2 0 012 2v3m2 4H10m0 0l3-3m-3 3l3 3" /></svg>
                                Copy Email Snippet
                            </button>
                        </div>

                        <div className="bg-black/40 rounded-xl p-6 border border-gray-700 font-mono text-xs md:text-sm text-gray-300 whitespace-pre-wrap leading-relaxed overflow-x-auto">
                            {snippet}
                        </div>
                    </div>
                </div>

                {/* RIGHT COLUMN (1/3): IMPORTANT DATES */}
                <div className="lg:col-span-1">
                    <div className="bg-gray-900/80 border border-gray-700 rounded-2xl p-6 sticky top-6 max-h-screen overflow-y-auto">
                        <div className="flex items-center gap-2 mb-6 pb-4 border-b border-gray-800">
                            <span className="text-xl">📅</span>
                            <h3 className="font-bold text-white text-lg">Upcoming Dates (2025)</h3>
                        </div>
                        
                        <div className="space-y-6">
                            {/* Public Holidays */}
                            <div>
                                <h4 className="text-xs font-bold text-amber-500 uppercase mb-3 tracking-wider">Public Holidays (National/Key)</h4>
                                <div className="space-y-2">
                                    {UPCOMING_DATES.filter(d => d.type === 'holiday').map((d, i) => (
                                        <div key={i} className="flex gap-3 items-start bg-gray-950/50 p-2 rounded-lg border border-gray-800 hover:border-gray-700 transition-colors">
                                            <div className="bg-gray-800 text-gray-300 text-[10px] font-bold px-2 py-1 rounded min-w-[70px] text-center">
                                                {new Date(d.date).toLocaleDateString('en-AU', { day: 'numeric', month: 'short' })}
                                            </div>
                                            <div className="text-xs text-gray-300 leading-tight py-0.5">{d.label}</div>
                                        </div>
                                    ))}
                                </div>
                            </div>

                            {/* School Holidays */}
                            <div>
                                <h4 className="text-xs font-bold text-sky-500 uppercase mb-3 tracking-wider">School Holidays (Approx)</h4>
                                <div className="space-y-2">
                                    {UPCOMING_DATES.filter(d => d.type === 'school').map((d, i) => (
                                        <div key={i} className="flex gap-3 items-start bg-gray-950/50 p-2 rounded-lg border border-gray-800 hover:border-gray-700 transition-colors">
                                            <div className="bg-sky-900/20 text-sky-400 text-[10px] font-bold px-2 py-1 rounded min-w-[70px] text-center">
                                                {d.date}
                                            </div>
                                            <div className="text-xs text-gray-300 leading-tight py-0.5">{d.label}</div>
                                        </div>
                                    ))}
                                </div>
                            </div>
                        </div>
                        
                        <div className="mt-6 p-3 bg-red-900/10 border border-red-900/30 rounded-lg">
                            <p className="text-[10px] text-red-300 leading-tight">
                                <strong>Reminder:</strong> Always double check specific state holidays (e.g. Labour Day, King's Birthday) as they vary significantly by state.
                            </p>
                        </div>
                    </div>
                </div>

            </div>
        </div>
    );
};

export default UrgencyCalculator;
