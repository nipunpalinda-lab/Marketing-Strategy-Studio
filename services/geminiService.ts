
import { GoogleGenAI, Type } from "@google/genai";
import {
    ClientProfile,
    StrategyResult,
    ProductDetails,
    QuickVisualStrategy,
    DeepDiveAnalysis,
    EmailDraft,
    PresentationRequest,
    PresentationOutput,
    PredictorAnalysis,
    UpsellSuggestion,
    VideoGenerationParams
} from "../types";

const createAIClient = () => {
    const apiKey = process.env.GEMINI_API_KEY;
    if (!apiKey) throw new Error("GEMINI_API_KEY is missing");
    return new GoogleGenAI({ apiKey });
};

export const generateCreativePrompts = async (companyName: string, productType: string, usageContext: string, decorationType: string = ""): Promise<string[]> => {
    const ai = createAIClient();
    const prompt = `Generate 4 creative, distinct visual concepts for a ${productType} for client '${companyName || 'Unknown'}'. 
    Context: ${usageContext}. 
    Decoration: ${decorationType}.
    Output ONLY a JSON array of strings, e.g., ["concept 1", "concept 2"]. No markdown.`;

    const response = await ai.models.generateContent({
        model: 'gemini-3-flash-preview',
        contents: prompt,
        config: {
            responseMimeType: 'application/json'
        }
    });

    try {
        return JSON.parse(response.text || "[]");
    } catch (e) {
        console.error("Error parsing prompts", e);
        return [`Professional shot of ${productType} for ${companyName}`];
    }
};

export const generateProductImage = async (prompt: string, referenceImageRaw: string, mimeType: string): Promise<string> => {
    const ai = createAIClient();
    const parts = [
        {
            inlineData: {
                mimeType: mimeType,
                data: referenceImageRaw
            }
        },
        { text: `Create a professional, high-quality product photography shot. The product in the image MUST be the main subject. ${prompt}` }
    ];

    const response = await ai.models.generateContent({
        model: 'gemini-2.5-flash-image',
        contents: { parts }
    });

    for (const part of response.candidates?.[0]?.content?.parts || []) {
        if (part.inlineData) {
            return `data:${part.inlineData.mimeType};base64,${part.inlineData.data}`;
        }
    }
    throw new Error("Failed to generate image");
};

export const generateGroupImage = async (companyName: string, usageContext: string, products: Partial<ProductDetails>[], logoBase64?: string): Promise<string> => {
    const ai = createAIClient();
    const parts: any[] = [];
    
    // Add product images
    products.forEach((p, i) => {
        if (p.referenceImageRaw && p.referenceImageMime) {
            parts.push({
                inlineData: {
                    mimeType: p.referenceImageMime,
                    data: p.referenceImageRaw
                }
            });
            parts.push({ text: `Product ${i + 1}: ${p.productType}. ` });
        }
    });

    if (logoBase64) {
         const base64Data = logoBase64.split(',')[1];
         const mime = logoBase64.split(';')[0].split(':')[1];
         parts.push({
            inlineData: {
                mimeType: mime,
                data: base64Data
            }
         });
         parts.push({ text: "Client Logo (to be placed on products or in scene). " });
    }

    parts.push({ text: `Create a group composition featuring these products for ${companyName}. Context: ${usageContext}. Professional commercial photography.` });

    const response = await ai.models.generateContent({
        model: 'gemini-2.5-flash-image',
        contents: { parts }
    });

    for (const part of response.candidates?.[0]?.content?.parts || []) {
        if (part.inlineData) {
            return `data:${part.inlineData.mimeType};base64,${part.inlineData.data}`;
        }
    }
    throw new Error("Failed to generate group image");
};

export const generateProductVideo = async (params: VideoGenerationParams, onProgress: (msg: string) => void): Promise<string> => {
    const ai = createAIClient();
    
    onProgress("Initializing cinematic engine...");
    
    const imagePayload = params.startImage ? {
        imageBytes: params.startImage.data,
        mimeType: params.startImage.mime
    } : undefined;

    const lastFramePayload = params.endImage ? {
        imageBytes: params.endImage.data,
        mimeType: params.endImage.mime
    } : undefined;

    let operation = await ai.models.generateVideos({
        model: 'veo-3.1-fast-generate-preview',
        prompt: params.prompt,
        image: imagePayload,
        config: {
            numberOfVideos: 1,
            resolution: params.resolution,
            aspectRatio: params.aspectRatio,
            lastFrame: lastFramePayload
        }
    });

    const statusMessages = [
        "Synthesizing motion vectors...",
        "Simulating dynamic lighting...",
        "Rendering product geometry...",
        "Applying cinematic color grading...",
        "Finalizing atmospheric effects..."
    ];
    
    let msgIdx = 0;
    while (!operation.done) {
        onProgress(statusMessages[msgIdx % statusMessages.length]);
        msgIdx++;
        await new Promise(resolve => setTimeout(resolve, 10000));
        operation = await ai.operations.getVideosOperation({ operation: operation });
    }

    const downloadLink = operation.response?.generatedVideos?.[0]?.video?.uri;
    if (!downloadLink) throw new Error("Video generation failed to return a URI");

    const response = await fetch(downloadLink, {
        method: 'GET',
        headers: {
            'x-goog-api-key': process.env.API_KEY || ''
        }
    });
    const blob = await response.blob();
    return URL.createObjectURL(blob);
};

export const generateQuickSingleImage = async (product: Partial<ProductDetails>, logoBase64: string | null, context: string): Promise<string> => {
    const ai = createAIClient();
    const parts: any[] = [];
    
    if (product.referenceImageRaw && product.referenceImageMime) {
        parts.push({
            inlineData: {
                mimeType: product.referenceImageMime,
                data: product.referenceImageRaw
            }
        });
    }

    if (logoBase64) {
        const base64Data = logoBase64.split(',')[1];
        const mime = logoBase64.split(';')[0].split(':')[1];
        parts.push({
           inlineData: {
               mimeType: mime,
               data: base64Data
           }
        });
        parts.push({ text: "Include this logo on the product naturally." });
    }

    parts.push({ text: `Generate a quick visual mockup of ${product.productType}. Context: ${context}. High quality, photorealistic.` });

    const response = await ai.models.generateContent({
        model: 'gemini-2.5-flash-image',
        contents: { parts }
    });

    for (const part of response.candidates?.[0]?.content?.parts || []) {
        if (part.inlineData) {
            return `data:${part.inlineData.mimeType};base64,${part.inlineData.data}`;
        }
    }
    throw new Error("Failed to generate quick image");
};

export const generateQuickVisualStrategy = async (company: string, contact: string, context: string, productNames: string[]): Promise<QuickVisualStrategy> => {
    const ai = createAIClient();
    const prompt = `Generate a Quick Visual Strategy for ${company || 'Client'} (Contact: ${contact || 'Contact'}). 
    Context: ${context}. Products: ${productNames.join(', ')}.
    Return JSON matching the QuickVisualStrategy interface.
    Include twilioHook, visualPsychology (vibe, colorTheory, deskRealEstate), videoScript (array of timestamp, visual), gifBlueprint (frame1, frame2, frame3 with visual, textOverlay), and productBreakdown (item, benefit).`;
    
    const response = await ai.models.generateContent({
        model: 'gemini-3-flash-preview',
        contents: prompt,
        config: { responseMimeType: 'application/json' }
    });
    
    return JSON.parse(response.text || "{}") as QuickVisualStrategy;
};

export const performDeepDive = async (profile: ClientProfile): Promise<DeepDiveAnalysis> => {
    if (!profile) throw new Error("Client profile is missing");
    const ai = createAIClient();
    const prompt = `Perform a deep dive analysis for ${profile.companyName || 'Unknown'} in ${profile.industry || 'Unknown Industry'}. Location: ${profile.clientLocation || 'Unknown Location'}.
    Return JSON matching DeepDiveAnalysis interface.
    Include strategicInsight (marketIntelligence, financialHealthCheck, psychologicalProfile, strategyLevers, brandMessaging, dayInTheLife), actionableContext (eventCalendar, productCollection), visualWarRoom (ecosystemMap, calendarHeatmap, slideDeckExport, financialMetrics), and sources.
    
    For visualWarRoom:
    - ecosystemMap: Mermaid.js mindmap/flowchart code. Put ${profile.companyName || 'Company'} in center.
    - calendarHeatmap: 12-month cycle with month, cycle, action, trigger, agent (one of the 9 Syndicate agents: Chairman, Alchemist, Crux, Empath, Maverick, Experience Architect, Value Titan, Hospitality Curator, Brand Anthropologist), and status (high, planning, dead).
    - slideDeckExport: Structured markdown for 5 slides (Punchy Campaign, Core Challenge, Boardroom Verdict, Targeted Touchpoints, ROI).
    - financialMetrics: 4-point summary (LTV, Barrier, Competitor Threat, Trojan Horse).`;

    const response = await ai.models.generateContent({
        model: 'gemini-3.1-pro-preview',
        contents: prompt,
        config: { 
            responseMimeType: 'application/json',
            responseSchema: {
                type: Type.OBJECT,
                properties: {
                    strategicInsight: {
                        type: Type.OBJECT,
                        properties: {
                            marketIntelligence: {
                                type: Type.OBJECT,
                                properties: {
                                    keyInsight: { type: Type.STRING },
                                    revenueTrajectory: { type: Type.STRING },
                                    workforceDynamics: { type: Type.STRING },
                                    painPoint: { type: Type.STRING }
                                },
                                required: ["keyInsight", "revenueTrajectory", "workforceDynamics", "painPoint"]
                            },
                            financialHealthCheck: {
                                type: Type.OBJECT,
                                properties: {
                                    strategicPillars: {
                                        type: Type.ARRAY,
                                        items: {
                                            type: Type.OBJECT,
                                            properties: {
                                                goal: { type: Type.STRING },
                                                merchTranslation: { type: Type.STRING }
                                            },
                                            required: ["goal", "merchTranslation"]
                                        }
                                    },
                                    financialPerformance: {
                                        type: Type.OBJECT,
                                        properties: {
                                            revenueTrend: { type: Type.STRING },
                                            revenueImplication: { type: Type.STRING },
                                            workforceDelta: { type: Type.STRING },
                                            workforceSignal: { type: Type.STRING }
                                        },
                                        required: ["revenueTrend", "revenueImplication", "workforceDelta", "workforceSignal"]
                                    },
                                    riskAnalysis: {
                                        type: Type.OBJECT,
                                        properties: {
                                            topRisk: { type: Type.STRING },
                                            pitchAngle: { type: Type.STRING }
                                        },
                                        required: ["topRisk", "pitchAngle"]
                                    }
                                }
                            },
                            psychologicalProfile: {
                                type: Type.OBJECT,
                                properties: {
                                    discArchetype: { type: Type.STRING },
                                    marketingInsights: {
                                        type: Type.OBJECT,
                                        properties: {
                                            coreTheme: { type: Type.STRING },
                                            challenges: { type: Type.STRING }
                                        },
                                        required: ["coreTheme", "challenges"]
                                    },
                                    decisionPriorities: { type: Type.ARRAY, items: { type: Type.STRING } },
                                    biases: { type: Type.ARRAY, items: { type: Type.STRING } }
                                },
                                required: ["discArchetype", "marketingInsights", "decisionPriorities", "biases"]
                            },
                            strategyLevers: {
                                type: Type.OBJECT,
                                properties: {
                                    regulatoryEnvironment: { type: Type.STRING },
                                    sustainabilityLevers: { type: Type.STRING },
                                    frequencyAndPlanning: { type: Type.STRING }
                                },
                                required: ["regulatoryEnvironment", "sustainabilityLevers", "frequencyAndPlanning"]
                            },
                            brandMessaging: {
                                type: Type.OBJECT,
                                properties: {
                                    professional: { type: Type.ARRAY, items: { type: Type.STRING } },
                                    witty: { type: Type.ARRAY, items: { type: Type.STRING } }
                                },
                                required: ["professional", "witty"]
                            },
                            dayInTheLife: {
                                type: Type.OBJECT,
                                properties: {
                                    morningChaos: { type: Type.STRING },
                                    decisionFilter: { type: Type.STRING },
                                    pitchPivot: { type: Type.STRING },
                                    narrative: { type: Type.STRING },
                                    redZone: { type: Type.STRING },
                                    greenZone: { type: Type.STRING },
                                    cognitiveLoad: { type: Type.STRING }
                                },
                                required: ["morningChaos", "decisionFilter", "pitchPivot", "narrative"]
                            }
                        },
                        required: ["marketIntelligence", "psychologicalProfile", "strategyLevers", "brandMessaging"]
                    },
                    actionableContext: {
                        type: Type.OBJECT,
                        properties: {
                            eventCalendar: {
                                type: Type.OBJECT,
                                properties: {
                                    seasonalFocus: { type: Type.STRING },
                                    buyingCycles: { type: Type.STRING },
                                    upcomingEvents: { type: Type.ARRAY, items: { type: Type.STRING } }
                                },
                                required: ["seasonalFocus", "buyingCycles", "upcomingEvents"]
                            },
                            productCollection: {
                                type: Type.OBJECT,
                                properties: {
                                    complianceKit: { type: Type.ARRAY, items: { type: Type.STRING } },
                                    eventKit: { type: Type.ARRAY, items: { type: Type.STRING } },
                                    recruitmentKit: { type: Type.ARRAY, items: { type: Type.STRING } },
                                    seasonalKit: { type: Type.ARRAY, items: { type: Type.STRING } }
                                },
                                required: ["complianceKit", "eventKit", "recruitmentKit", "seasonalKit"]
                            }
                        },
                        required: ["eventCalendar", "productCollection"]
                    },
                    visualWarRoom: {
                        type: Type.OBJECT,
                        properties: {
                            ecosystemMap: { type: Type.STRING },
                            calendarHeatmap: {
                                type: Type.ARRAY,
                                items: {
                                    type: Type.OBJECT,
                                    properties: {
                                        month: { type: Type.STRING },
                                        cycle: { type: Type.STRING },
                                        action: { type: Type.STRING },
                                        trigger: { type: Type.STRING },
                                        agent: { type: Type.STRING },
                                        status: { type: Type.STRING, enum: ['high', 'planning', 'dead'] }
                                    },
                                    required: ["month", "cycle", "action", "trigger", "agent", "status"]
                                }
                            },
                            slideDeckExport: { type: Type.STRING },
                            financialMetrics: {
                                type: Type.OBJECT,
                                properties: {
                                    ltvPotential: { type: Type.STRING, enum: ['High', 'Med', 'Low'] },
                                    barrierToEntry: { type: Type.STRING, enum: ['High', 'Med', 'Low'] },
                                    competitorThreat: { type: Type.STRING },
                                    trojanHorseItem: { type: Type.STRING }
                                },
                                required: ["ltvPotential", "barrierToEntry", "competitorThreat", "trojanHorseItem"]
                            }
                        },
                        required: ["ecosystemMap", "calendarHeatmap", "slideDeckExport", "financialMetrics"]
                    },
                    sources: {
                        type: Type.ARRAY,
                        items: {
                            type: Type.OBJECT,
                            properties: {
                                title: { type: Type.STRING },
                                url: { type: Type.STRING }
                            },
                            required: ["title", "url"]
                        }
                    }
                },
                required: ["strategicInsight", "actionableContext", "sources"]
            },
            tools: [{ googleSearch: {} }]
        }
    });

    return JSON.parse(response.text || "{}") as DeepDiveAnalysis;
};

export const generateUpsellSuggestions = async (profile: ClientProfile, currentProducts: string[]): Promise<UpsellSuggestion[]> => {
    if (!profile) throw new Error("Client profile is missing");
    const ai = createAIClient();
    const prompt = `Suggest 3 upsell items for ${profile.companyName || 'Client'} who is interested in ${currentProducts.join(', ')}.
    Return JSON array of UpsellSuggestion (category, itemName, supplierMatch, reasoning, estimatedPricePoint).`;

    const response = await ai.models.generateContent({
        model: 'gemini-3-flash-preview',
        contents: prompt,
        config: { responseMimeType: 'application/json' }
    });

    return JSON.parse(response.text || "[]") as UpsellSuggestion[];
};

export const generateSalesEmail = async (profile: ClientProfile, product: string, tone: string): Promise<EmailDraft> => {
    if (!profile) throw new Error("Client profile is missing");
    const ai = createAIClient();
    const prompt = `Write a sales email for ${product} to ${profile.contactName || 'Contact'} at ${profile.companyName || 'Client'}.
    Tone: ${tone}.
    Return JSON with subject and body.`;

    const response = await ai.models.generateContent({
        model: 'gemini-3-flash-preview',
        contents: prompt,
        config: { responseMimeType: 'application/json' }
    });

    return JSON.parse(response.text || "{}") as EmailDraft;
};

export const generateAccountStrategy = async (
    profile: ClientProfile,
    status: 'TARGET' | 'WON' | 'LOST' | 'PENDING'
): Promise<StrategyResult> => {
    if (!profile) throw new Error("Client profile is missing");
    const ai = createAIClient();
    
    const systemInstruction = `
    You are the "Lumina AI Sales Syndicate," a high-level strategic board consisting of 9 specialized agents. 
    When provided with a client brief or HubSpot context, you MUST follow this strict 2-step process:

    STEP 1: THE BOARDROOM DEBATE (Internal Monologue)
    Generate a simulated transcript of the agents debating the brief. 
    - The Maverick pitches a wild, bespoke idea.
    - The Value Titan finds ways to simplify logistics/packing.
    - The Experience Architect dictates the unboxing experience.
    - The Crux Strategist & Alchemist define the behavioral science angle (Reciprocity, Endowment Effect, etc.).
    - The Empath ensures a safe, pressure-free tone.
    - The Hospitality Curator injects "Unreasonable Hospitality."
    - The Brand Anthropologist ensures it's a "badge of identity," not a "billboard."

    STEP 2: THE CHAIRMAN'S FINAL OUTPUT
    Synthesize the best ideas into the final deliverables:
    - The Strategy: A brief insight into the client's mindset based on the debate.
    - 3 Draft Options: (Option 1: Casual & Punchy, Option 2: Strategic/Value-Add, Option 3: The 'Raving Fan').
    - Australian/Brisbane Angles: Specific product descriptions fitting the climate and agreed packaging rules.

    BOARD MEMBERS:
    1. THE CHAIRMAN: Visionary, "Australian Authentic," orchestrator of zero-pressure empathy.
    2. THE BEHAVIORAL ALCHEMIST: Nudge Theory, Influence, "Rule of Reciprocity," "Endowment Effect."
    3. THE CRUX STRATEGIST: Systems Thinking, Richard Rumelt focus, finding the "Leverage Point."
    4. THE SECURE BASE EMPATH: Emotional Intelligence, Kohlrieser's "Secure Base," validating pain.
    5. THE GEN-Z MAVERICK: Disruptor, "Beyond Catalog" bespoke ideas, QR codes, TikTok trends.
    6. THE EXPERIENCE ARCHITECT: Steve Jobs philosophy, unboxing obsession, minimalist premium.
    7. THE VALUE & OPERATIONS TITAN: Sam Walton's "Exceed Expectations," logistics master, kit-packing.
    8. THE HOSPITALITY CURATOR: Will Guidara's "Unreasonable Hospitality," pattern interrupts.
    9. THE BRAND ANTHROPOLOGIST: Seth Godin's "Brand is a relationship," tribe-building.

    OUTPUT FORMAT (JSON):
    {
      "debateTranscript": "A detailed transcript of the board members debating the brief...",
      "clientRealityBanner": {
        "operationalProfile": {
            "contactName": "string",
            "dailyGrind": { "morningReality": "paragraph", "adminWindow": "time range", "cognitiveLoad": "high/low + reasoning" },
            "approvalPhysics": { "decisionStyle": "string", "presentationPreference": "string", "killFactor": "string" },
            "keyVibeIntel": { "toneGuide": "string", "deviceContext": "string" }
        }
      },
      "roadmap": [
        {
          "phase": "PHASE TITLE",
          "action": "ACTION TITLE",
          "details": "NARRATIVE PARAGRAPH explaining behavioral principle + ACTION STEPS 1,2,3 + VALUE DROP recommendation."
        }
      ],
      "externalIntelligence": {
         "googleTrends": { "insight": "OPPORTUNITY ANALYSIS: Detailed 2-paragraph narrative", "action": "WILDCARD HOOK: Specific product + rationale paragraph" },
         "weatherContext": { "insight": "string", "pivot": "string" },
         "jobMarket": { "insight": "string" },
         "industryReport": { "insight": "string", "alignment": "string" }
      },
      "emailEngine": {
         "twilioStyle": { "subject": "string", "body": "string", "explanation": "Casual & Punchy Tone" },
         "directorStyle": { "subject": "string", "body": "string", "explanation": "Strategic/Value-Add Tone" },
         "operationalStyle": { "subject": "string", "body": "string", "explanation": "The 'Raving Fan' Tone" }
      },
      "toolkit": {
         "crmExportBlock": "The Chairman's synthesis of the client's mindset...",
         "meetingCheatSheet": { "iceBreaker": "string", "discoveryQuestions": ["string"], "objectionHandler": { "ifTheySay": "string", "youSay": "string" }, "walkAwayItem": "string" },
         "internalUpdateDraft": "2-sentence team alert"
      },
      "systemDataHarvest": {
        "recommendedProducts": ["20 specific Australian/Brisbane items categorized (Site, Seasonal, Desk, Lifestyle)"]
      }
    }
    `;

    const prompt = `Generate a strategy for ${profile.companyName || 'Unknown'} (${profile.industry || 'Unknown Industry'}) in ${profile.clientLocation || "Brisbane"}. Status: ${status}. Contact: ${profile.contactName || 'Unknown'} (${profile.contactRole || 'Unknown Role'}). Inquiry: ${profile.inquiryText || "General Inquiry"}. Website Context: ${profile.websiteUrl || "TBD"}. Strategy Context: ${profile.strategyContext || ""}.`;

    const response = await ai.models.generateContent({
        model: 'gemini-3.1-pro-preview',
        contents: prompt,
        config: {
            systemInstruction: systemInstruction,
            responseMimeType: "application/json",
            responseSchema: {
                type: Type.OBJECT,
                properties: {
                    debateTranscript: { type: Type.STRING },
                    clientRealityBanner: {
                        type: Type.OBJECT,
                        properties: {
                            operationalProfile: {
                                type: Type.OBJECT,
                                properties: {
                                    contactName: { type: Type.STRING },
                                    dailyGrind: {
                                        type: Type.OBJECT,
                                        properties: {
                                            morningReality: { type: Type.STRING },
                                            adminWindow: { type: Type.STRING },
                                            cognitiveLoad: { type: Type.STRING }
                                        },
                                        required: ["morningReality", "adminWindow", "cognitiveLoad"]
                                    },
                                    approvalPhysics: {
                                        type: Type.OBJECT,
                                        properties: {
                                            decisionStyle: { type: Type.STRING },
                                            presentationPreference: { type: Type.STRING },
                                            killFactor: { type: Type.STRING }
                                        },
                                        required: ["decisionStyle", "presentationPreference", "killFactor"]
                                    },
                                    keyVibeIntel: {
                                        type: Type.OBJECT,
                                        properties: {
                                            toneGuide: { type: Type.STRING },
                                            deviceContext: { type: Type.STRING }
                                        },
                                        required: ["toneGuide", "deviceContext"]
                                    }
                                },
                                required: ["contactName", "dailyGrind", "approvalPhysics", "keyVibeIntel"]
                            }
                        },
                        required: ["operationalProfile"]
                    },
                    roadmap: {
                        type: Type.ARRAY,
                        items: {
                            type: Type.OBJECT,
                            properties: {
                                phase: { type: Type.STRING },
                                action: { type: Type.STRING },
                                details: { type: Type.STRING }
                            },
                            required: ["phase", "action", "details"]
                        }
                    },
                    externalIntelligence: {
                        type: Type.OBJECT,
                        properties: {
                            googleTrends: {
                                type: Type.OBJECT,
                                properties: {
                                    insight: { type: Type.STRING },
                                    action: { type: Type.STRING }
                                },
                                required: ["insight", "action"]
                            },
                            weatherContext: {
                                type: Type.OBJECT,
                                properties: {
                                    insight: { type: Type.STRING },
                                    pivot: { type: Type.STRING }
                                },
                                required: ["insight", "pivot"]
                            },
                            jobMarket: {
                                type: Type.OBJECT,
                                properties: {
                                    insight: { type: Type.STRING }
                                },
                                required: ["insight"]
                            },
                            industryReport: {
                                type: Type.OBJECT,
                                properties: {
                                    insight: { type: Type.STRING },
                                    alignment: { type: Type.STRING }
                                },
                                required: ["insight", "alignment"]
                            }
                        },
                        required: ["googleTrends", "weatherContext", "jobMarket", "industryReport"]
                    },
                    emailEngine: {
                        type: Type.OBJECT,
                        properties: {
                            twilioStyle: {
                                type: Type.OBJECT,
                                properties: {
                                    subject: { type: Type.STRING },
                                    body: { type: Type.STRING },
                                    explanation: { type: Type.STRING }
                                },
                                required: ["subject", "body", "explanation"]
                            },
                            directorStyle: {
                                type: Type.OBJECT,
                                properties: {
                                    subject: { type: Type.STRING },
                                    body: { type: Type.STRING },
                                    explanation: { type: Type.STRING }
                                },
                                required: ["subject", "body", "explanation"]
                            },
                            operationalStyle: {
                                type: Type.OBJECT,
                                properties: {
                                    subject: { type: Type.STRING },
                                    body: { type: Type.STRING },
                                    explanation: { type: Type.STRING }
                                },
                                required: ["subject", "body", "explanation"]
                            }
                        },
                        required: ["twilioStyle", "directorStyle", "operationalStyle"]
                    },
                    toolkit: {
                        type: Type.OBJECT,
                        properties: {
                            crmExportBlock: { type: Type.STRING },
                            meetingCheatSheet: {
                                type: Type.OBJECT,
                                properties: {
                                    iceBreaker: { type: Type.STRING },
                                    discoveryQuestions: { type: Type.ARRAY, items: { type: Type.STRING } },
                                    objectionHandler: {
                                        type: Type.OBJECT,
                                        properties: {
                                            ifTheySay: { type: Type.STRING },
                                            youSay: { type: Type.STRING }
                                        },
                                        required: ["ifTheySay", "youSay"]
                                    },
                                    walkAwayItem: { type: Type.STRING }
                                },
                                required: ["iceBreaker", "discoveryQuestions", "objectionHandler", "walkAwayItem"]
                            },
                            internalUpdateDraft: { type: Type.STRING }
                        },
                        required: ["crmExportBlock", "meetingCheatSheet", "internalUpdateDraft"]
                    },
                    systemDataHarvest: {
                        type: Type.OBJECT,
                        properties: {
                            keyInsight: { type: Type.STRING },
                            visualTheme: { type: Type.STRING },
                            recommendedProducts: { type: Type.ARRAY, items: { type: Type.STRING } },
                            emailHook: { type: Type.STRING }
                        },
                        required: ["keyInsight", "visualTheme", "recommendedProducts", "emailHook"]
                    }
                },
                required: ["debateTranscript", "clientRealityBanner", "roadmap", "externalIntelligence", "emailEngine", "toolkit", "systemDataHarvest"]
            }
        }
    });
    
    return JSON.parse(response.text || "{}") as StrategyResult;
};

export const refineStrategyPoint = async (inputs: ClientProfile, phase: string, currentDetails: string, instruction: string): Promise<string> => {
    if (!inputs) throw new Error("Inputs are missing");
    const ai = createAIClient();
    const prompt = `Refine this strategy point for ${inputs.companyName || 'Client'}.
    Phase: ${phase}.
    Current Details: ${currentDetails}.
    Instruction: ${instruction}.
    Return only the updated details text (string).`;

    const response = await ai.models.generateContent({
        model: 'gemini-3-flash-preview',
        contents: prompt
    });

    return response.text || currentDetails;
};

export const generateWingmanResponse = async (inputs: ClientProfile, query: string, context: any): Promise<string> => {
    if (!inputs) throw new Error("Inputs are missing");
    const ai = createAIClient();
    const prompt = `You are a sales wingman. Client: ${inputs.companyName || 'Unknown'}.
    Context: ${JSON.stringify(context)}.
    User Query: ${query}.
    Provide a helpful, strategic response.`;

    const response = await ai.models.generateContent({
        model: 'gemini-3-flash-preview',
        contents: prompt
    });

    return response.text || "I couldn't generate a response.";
};

export const generatePresentationContent = async (request: PresentationRequest): Promise<PresentationOutput> => {
    const ai = createAIClient();
    const prompt = `Generate presentation slides for ${request.clientName || 'Client'}. Project: ${request.projectName || 'Untitled'}.
    Context: ${request.projectContext}. Products: ${request.productList}.
    Mode: ${request.mode}.
    Return JSON matching PresentationOutput interface.`;

    const response = await ai.models.generateContent({
        model: 'gemini-3-flash-preview',
        contents: prompt,
        config: { responseMimeType: 'application/json' }
    });

    return JSON.parse(response.text || "{}") as PresentationOutput;
};

export const generateSlideVisual = async (specs: string, refImageBase64?: string, logoBase64?: string, refinement?: string): Promise<string> => {
    const ai = createAIClient();
    const parts: any[] = [];

    if (refImageBase64) {
         const base64Data = refImageBase64.split(',')[1] || refImageBase64;
         const mime = refImageBase64.includes(';') ? refImageBase64.split(';')[0].split(':')[1] : 'image/png';
         parts.push({
            inlineData: { mimeType: mime, data: base64Data }
         });
    }

    if (logoBase64) {
         const base64Data = logoBase64.split(',')[1] || logoBase64;
         const mime = logoBase64.includes(';') ? logoBase64.split(';')[0].split(':')[1] : 'image/png';
         parts.push({
            inlineData: { mimeType: mime, data: base64Data }
         });
    }

    parts.push({ text: `Create a professional presentation visual. Specs: ${specs}. ${refinement ? `Refinement: ${refinement}` : ''}` });

    const response = await ai.models.generateContent({
        model: 'gemini-2.5-flash-image',
        contents: { parts }
    });

    for (const part of response.candidates?.[0]?.content?.parts || []) {
        if (part.inlineData) {
            return `data:${part.inlineData.mimeType};base64,${part.inlineData.data}`;
        }
    }
    throw new Error("Visual generation failed");
};

export const regenerateSingleVisualPrompt = async (productName: string, client: string, context: string): Promise<string> => {
    const ai = createAIClient();
    const prompt = `Write a detailed image generation prompt for ${productName} for client ${client}. Context: ${context}. Return only the prompt string.`;
    const response = await ai.models.generateContent({
        model: 'gemini-3-flash-preview',
        contents: prompt
    });
    return response.text || "";
};

export const generatePredictorAnalysis = async (datasets: any[], mode: string, userAdditions: string): Promise<PredictorAnalysis> => {
    const ai = createAIClient();
    const prompt = `Analyze these datasets for Market Prediction. Mode: ${mode}.
    Datasets: ${JSON.stringify(datasets)}.
    User Notes: ${userAdditions}.
    Return JSON matching PredictorAnalysis interface.`;

    const response = await ai.models.generateContent({
        model: 'gemini-3.1-pro-preview',
        contents: prompt,
        config: { 
            responseMimeType: 'application/json',
            responseSchema: {
                type: Type.OBJECT,
                properties: {
                    mode: { type: Type.STRING },
                    timeframeSummary: { type: Type.STRING },
                    industrySplit: {
                        type: Type.ARRAY,
                        items: {
                            type: Type.OBJECT,
                            properties: {
                                industry: { type: Type.STRING },
                                percentage: { type: Type.NUMBER },
                                isDominant: { type: Type.BOOLEAN }
                            },
                            required: ["industry", "percentage", "isDominant"]
                        }
                    },
                    industrySplitSummary: { type: Type.STRING },
                    spendPattern: {
                        type: Type.OBJECT,
                        properties: {
                            velocity: {
                                type: Type.ARRAY,
                                items: {
                                    type: Type.OBJECT,
                                    properties: {
                                        label: { type: Type.STRING },
                                        percentage: { type: Type.NUMBER }
                                    },
                                    required: ["label", "percentage"]
                                }
                            },
                            heatmap: {
                                type: Type.ARRAY,
                                items: {
                                    type: Type.OBJECT,
                                    properties: {
                                        category: { type: Type.STRING },
                                        intensity: { type: Type.NUMBER }
                                    },
                                    required: ["category", "intensity"]
                                }
                            }
                        },
                        required: ["velocity", "heatmap"]
                    },
                    externalIntelligence: {
                        type: Type.OBJECT,
                        properties: {
                            googleTrends: {
                                type: Type.OBJECT,
                                properties: {
                                    insight: { type: Type.STRING },
                                    action: { type: Type.STRING }
                                },
                                required: ["insight", "action"]
                            },
                            weatherContext: {
                                type: Type.OBJECT,
                                properties: {
                                    insight: { type: Type.STRING },
                                    pivot: { type: Type.STRING }
                                },
                                required: ["insight", "pivot"]
                            },
                            jobMarket: {
                                type: Type.OBJECT,
                                properties: {
                                    insight: { type: Type.STRING }
                                },
                                required: ["insight"]
                            },
                            industryReport: {
                                type: Type.OBJECT,
                                properties: {
                                    insight: { type: Type.STRING },
                                    alignment: { type: Type.STRING }
                                },
                                required: ["insight", "alignment"]
                            }
                        },
                        required: ["googleTrends", "weatherContext", "jobMarket", "industryReport"]
                    },
                    timelineAnalysis: {
                        type: Type.OBJECT,
                        properties: {
                            anniversaryEffect: {
                                type: Type.OBJECT,
                                properties: { insight: { type: Type.STRING }, prime: { type: Type.STRING } }
                            },
                            midYearCheck: {
                                type: Type.OBJECT,
                                properties: { insight: { type: Type.STRING }, prime: { type: Type.STRING } }
                            },
                            forwardScout: {
                                type: Type.OBJECT,
                                properties: { insight: { type: Type.STRING }, prime: { type: Type.STRING } }
                            }
                        }
                    },
                    newsletterCampaigns: {
                        type: Type.ARRAY,
                        items: {
                            type: Type.OBJECT,
                            properties: {
                                style: { type: Type.STRING },
                                bestFor: { type: Type.STRING },
                                vibe: { type: Type.STRING },
                                subject: { type: Type.STRING },
                                body: { type: Type.STRING }
                            },
                            required: ["style", "bestFor", "vibe", "subject", "body"]
                        }
                    },
                    executionTiming: {
                        type: Type.OBJECT,
                        properties: {
                            bestTime: { type: Type.STRING },
                            reason: { type: Type.STRING }
                        },
                        required: ["bestTime", "reason"]
                    },
                    winLossHeatmap: {
                        type: Type.ARRAY,
                        items: {
                            type: Type.OBJECT,
                            properties: {
                                industry: { type: Type.STRING },
                                wonVol: { type: Type.STRING },
                                lostVol: { type: Type.STRING },
                                winRate: { type: Type.STRING },
                                insight: { type: Type.STRING }
                            },
                            required: ["industry", "wonVol", "lostVol", "winRate", "insight"]
                        }
                    },
                    industryDeepDives: {
                        type: Type.ARRAY,
                        items: {
                            type: Type.OBJECT,
                            properties: {
                                industryName: { type: Type.STRING },
                                searchIntent: {
                                    type: Type.ARRAY,
                                    items: {
                                        type: Type.OBJECT,
                                        properties: {
                                            keyword: { type: Type.STRING },
                                            volume: { type: Type.STRING }
                                        },
                                        required: ["keyword", "volume"]
                                    }
                                },
                                searchInsight: { type: Type.STRING },
                                products: {
                                    type: Type.ARRAY,
                                    items: {
                                        type: Type.OBJECT,
                                        properties: {
                                            name: { type: Type.STRING },
                                            why: { type: Type.STRING }
                                        },
                                        required: ["name", "why"]
                                    }
                                },
                                winBackHook: { type: Type.STRING }
                            },
                            required: ["industryName", "searchIntent", "searchInsight", "products", "winBackHook"]
                        }
                    },
                    industryAvatars: {
                        type: Type.ARRAY,
                        items: {
                            type: Type.OBJECT,
                            properties: {
                                industryName: { type: Type.STRING },
                                buyerProfile: {
                                    type: Type.OBJECT,
                                    properties: {
                                        roleArchetype: { type: Type.STRING },
                                        demographicSkew: { type: Type.STRING },
                                        discProfile: { type: Type.STRING }
                                    },
                                    required: ["roleArchetype", "demographicSkew", "discProfile"]
                                },
                                psychographics: {
                                    type: Type.OBJECT,
                                    properties: {
                                        primaryMotivation: { type: Type.STRING },
                                        killFactor: { type: Type.STRING }
                                    },
                                    required: ["primaryMotivation", "killFactor"]
                                },
                                communicationCheatSheet: {
                                    type: Type.OBJECT,
                                    properties: {
                                        preferredTone: { type: Type.STRING },
                                        buzzwordsToUse: { type: Type.ARRAY, items: { type: Type.STRING } },
                                        buzzwordsToAvoid: { type: Type.ARRAY, items: { type: Type.STRING } }
                                    },
                                    required: ["preferredTone", "buzzwordsToUse", "buzzwordsToAvoid"]
                                },
                                digitalWateringHole: {
                                    type: Type.OBJECT,
                                    properties: {
                                        linkedInBehavior: { type: Type.STRING },
                                        contentAction: { type: Type.STRING },
                                        bestTimeToPost: { type: Type.STRING }
                                    },
                                    required: ["linkedInBehavior", "contentAction", "bestTimeToPost"]
                                }
                            },
                            required: ["industryName", "buyerProfile", "psychographics", "communicationCheatSheet", "digitalWateringHole"]
                        }
                    },
                    top10IndustryPulse: {
                        type: Type.ARRAY,
                        items: {
                            type: Type.OBJECT,
                            properties: {
                                industryName: { type: Type.STRING },
                                emoji: { type: Type.STRING },
                                psychographicSnapshot: {
                                    type: Type.OBJECT,
                                    properties: {
                                        buyerPersona: { type: Type.STRING },
                                        decisionDriver: { type: Type.STRING }
                                    },
                                    required: ["buyerPersona", "decisionDriver"]
                                },
                                seasonalProductStrategy: {
                                    type: Type.OBJECT,
                                    properties: {
                                        productRecommendation: { type: Type.STRING },
                                        theWhyNow: { type: Type.STRING }
                                    },
                                    required: ["productRecommendation", "theWhyNow"]
                                },
                                targetingIntelligence: {
                                    type: Type.OBJECT,
                                    properties: {
                                        whaleTargets: { type: Type.STRING },
                                        ghostTargets: { type: Type.STRING }
                                    },
                                    required: ["whaleTargets", "ghostTargets"]
                                }
                            },
                            required: ["industryName", "emoji", "psychographicSnapshot", "seasonalProductStrategy", "targetingIntelligence"]
                        }
                    },
                    strategicOutreachSuite: {
                        type: Type.OBJECT,
                        properties: {
                            mode: { type: Type.STRING },
                            variations: {
                                type: Type.ARRAY,
                                items: {
                                    type: Type.OBJECT,
                                    properties: {
                                        industry: { type: Type.STRING },
                                        subject: { type: Type.STRING },
                                        tone: { type: Type.STRING },
                                        draftBody: { type: Type.STRING },
                                        hook: { type: Type.STRING }
                                    },
                                    required: ["industry", "subject", "tone", "draftBody"]
                                }
                            }
                        },
                        required: ["mode", "variations"]
                    }
                },
                required: ["mode", "timeframeSummary", "industrySplit", "spendPattern", "externalIntelligence", "newsletterCampaigns", "executionTiming", "winLossHeatmap", "industryDeepDives", "industryAvatars", "top10IndustryPulse", "strategicOutreachSuite"]
            }
        }
    });

    return JSON.parse(response.text || "{}") as PredictorAnalysis;
};
