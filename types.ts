
export type AppStep = 'input' | 'prompts' | 'image_generating' | 'image_ready' | 'vision_board';

// Navigation Tabs
export type DashboardTab = 'landing' | 'discovery' | 'quick_visual' | 'visuals' | 'video_studio' | 'communication' | 'strategy' | 'presentation' | 'predictor' | 'calculator';

export interface ProductDetails {
  id: string;
  companyName: string;
  productType: string;
  referenceImageBase64: string;
  referenceImageRaw: string;
  referenceImageMime: string;
  decorationPosition?: string;
  decorationType?: string;
  productDimensions?: string;
}

export interface CampaignContext {
    companyName: string;
    clientLogoBase64?: string;
    usageContext: string;
    isGroupShot?: boolean;
}

export interface GeneratedResult {
  id: string;
  productId: string;
  url: string;
  promptUsed: string;
}

export interface VisionBoardData {
  clientName: string;
  clientContact: string;
  productName: string;
  keyFeatures: string[];
  decorationType: string;
  decorationPosition?: string;
  productDimensions?: string;
  logoBase64?: string;
  watermarkBase64?: string;
  themeColor?: string;
}

export enum ImageAspectRatio {
  SQUARE = '1:1',
  PORTRAIT = '3:4',
  LANDSCAPE = '4:3'
}

// --- Video Generation Types ---

export interface VideoGenerationParams {
    prompt: string;
    startImage?: { data: string, mime: string };
    endImage?: { data: string, mime: string };
    aspectRatio: '16:9' | '9:16';
    resolution: '720p' | '1080p';
}

// --- CRM/Sales Types ---

export interface ClientProfile {
  id?: string;
  companyName: string;
  websiteUrl?: string;
  companyLinkedIn?: string;
  inquiryText?: string;
  shortDescription?: string;
  contactName: string;
  contactRole: string; 
  linkedInUrl?: string;
  clientLocation?: string;
  industry: string;
  occasion: string; 
  inquiredProducts: string[];
  strategyContext?: string;
}

export interface DiscoverySession {
    id: string;
    name: string;
    profile: ClientProfile;
    data: DeepDiveAnalysis | null;
    lastUpdated: number;
}

export interface FinancialHealthCheck {
    strategicPillars: {
        goal: string;
        merchTranslation: string;
    }[];
    financialPerformance: {
        revenueTrend: string;
        revenueImplication: string;
        workforceDelta: string;
        workforceSignal: string;
    };
    riskAnalysis: {
        topRisk: string;
        pitchAngle: string;
    };
}

export interface VisualWarRoom {
    ecosystemMap: string; // Mermaid.js code
    calendarHeatmap: {
        month: string;
        cycle: string;
        action: string;
        trigger: string;
        agent: string;
        status: 'high' | 'planning' | 'dead';
    }[];
    slideDeckExport: string; // Markdown format
    financialMetrics: {
        ltvPotential: 'High' | 'Med' | 'Low';
        barrierToEntry: 'High' | 'Med' | 'Low';
        competitorThreat: string;
        trojanHorseItem: string;
    };
}

export interface DeepDiveAnalysis {
    strategicInsight: {
        marketIntelligence: {
            keyInsight: string;
            revenueTrajectory: string;
            workforceDynamics: string;
            painPoint: string;
        };
        financialHealthCheck: FinancialHealthCheck;
        psychologicalProfile: {
            discArchetype: string;
            marketingInsights: {
                coreTheme: string;
                challenges: string;
            };
            decisionPriorities: string[];
            biases: string[];
        };
        strategyLevers: {
            regulatoryEnvironment: string;
            sustainabilityLevers: string;
            frequencyAndPlanning: string;
        };
        brandMessaging: {
            professional: string[];
            witty: string[];
        };
        dayInTheLife?: {
            morningChaos: string;
            decisionFilter: string;
            pitchPivot: string;
            narrative: string;
            redZone?: string;
            greenZone?: string;
            cognitiveLoad?: string;
        };
    };
    actionableContext: {
        eventCalendar: {
            seasonalFocus: string;
            buyingCycles: string;
            upcomingEvents: string[];
        };
        productCollection: {
            complianceKit: string[];
            eventKit: string[];
            recruitmentKit: string[];
            seasonalKit: string[];
        };
    };
    visualWarRoom?: VisualWarRoom;
    sources: { title: string, url: string }[];
}

export interface UpsellSuggestion {
  category: string;
  itemName: string;
  supplierMatch: string;
  reasoning: string;
  estimatedPricePoint: string;
}

export interface EmailDraft {
  subject: string;
  body: string;
  tone: string;
}

export interface StrategyPoint {
  phase: string;
  action: string;
  details: string;
}

// New: External Data Intelligence Interface
export interface ExternalIntelligence {
    googleTrends: {
        insight: string;
        action: string;
    };
    weatherContext: {
        insight: string;
        pivot: string;
    };
    jobMarket: {
        insight: string;
    };
    industryReport: {
        insight: string;
        alignment: string;
    };
}

export interface InternalToolkit {
    crmExportBlock: string;
    meetingCheatSheet: {
        iceBreaker: string;
        discoveryQuestions: string[];
        objectionHandler: { ifTheySay: string; youSay: string; };
        walkAwayItem: string;
    };
    internalUpdateDraft: string;
}

export interface HandoverPacket {
    projectContext: {
        projectName: string;
        company: string;
        contact: string;
        role: string;
        linkedInSummary: string;
    };
    strategicCore: {
        goal: string;
        keyInsight: string;
        visualTheme: string;
    };
    productSelection: {
        name: string;
        reason: string;
        visualPrompt: string;
    }[];
    externalDataSnippet: string;
}

export interface VisualHandoverPacket {
    visualSceneContext: {
        sceneDescription: string;
        lightingMood: string;
        propSuggestions: string;
        visualPsychology: string;
    };
    productFocus: {
        heroItem: string;
        logoPlacement: string;
    };
}

export interface ClientRealityBanner {
    operationalProfile: {
        contactName: string;
        dailyGrind: {
            morningReality: string;
            adminWindow: string;
            cognitiveLoad: string;
        };
        approvalPhysics: {
            decisionStyle: string;
            presentationPreference: string;
            killFactor: string;
        };
        keyVibeIntel: {
            toneGuide: string;
            deviceContext: string;
        };
    }
}

export interface StrategyEmail {
    subject: string;
    body: string;
    explanation: string;
}

export interface StrategyResult {
    debateTranscript?: string; // STEP 1: THE BOARDROOM DEBATE
    clientRealityBanner?: ClientRealityBanner; // Phase 0: Client Reality
    roadmap: StrategyPoint[];
    toolkit?: InternalToolkit;
    externalIntelligence?: ExternalIntelligence;
    emailEngine?: {
        twilioStyle: StrategyEmail;
        directorStyle: StrategyEmail;
        operationalStyle: StrategyEmail;
    };
    handoverPacket?: HandoverPacket; // Phase 5: Presentation
    visualHandoverPacket?: VisualHandoverPacket; // Phase 5: Visuals
    
    // NEW: System Data Harvest (Hidden Block)
    systemDataHarvest?: {
        keyInsight: string;
        visualTheme: string;
        recommendedProducts: string[];
        emailHook: string;
    };
}

export interface StrategySession {
  id: string;
  name: string;
  inputs: ClientProfile;
  data: StrategyResult; // Updated to include intelligence
}

// --- Project Master Record ---
export interface ProjectData {
  id: string;
  clientName: string;
  industry: string;
  contactName: string;
  contactRole: string;
  websiteUrl: string;
  linkedInUrl: string;
  status: 'TARGET' | 'PENDING' | 'WON' | 'LOST';
  location: string;
  inquiryContext: string;
  companyLinkedIn?: string;
  
  // Intelligence (Auto-filled by AI)
  keyInsight?: string;
  visualTheme?: string;
  recommendedProducts?: string[];
  nextActionDate?: string;
  emailHook?: string;
  
  // Snapshot of other tool states (optional, for restoration)
  activeProducts?: ProductDetails[];
  generatedImages?: GeneratedResult[];
  campaignContext?: CampaignContext;
}

// --- Predictor Types ---

export interface IndustrySplitItem {
    industry: string;
    percentage: number;
    isDominant: boolean;
}

export interface SpendPattern {
    velocity: {
        label: string;
        percentage: number;
    }[];
    heatmap: {
        category: string;
        intensity: 1 | 2 | 3 | 4 | 5;
    }[];
}

export interface ComparativeAnalysis {
    comparisonType: string;
    volumeShift: {
        dataPoints: { label: string, value: string, numericValue?: number }[];
        insight: string;
    };
    industryMigration: {
        growingSector: string;
        shrinkingSector: string;
        why: string;
    };
    winLoss?: {
        winningDNA: string;
        losingPattern: string;
        actionableFix: string;
    };
    seasonalDrift?: {
        shift: string;
        lesson: string;
    };
    churnList: string[];
    reEngagementScript: EmailDraft;
}

export interface TimelineAnalysis {
    anniversaryEffect?: { insight: string; prime: string };
    midYearCheck?: { insight: string; prime: string };
    forwardScout?: { insight: string; prime: string };
}

export interface ExternalDataDeepDive {
    keyIndustryDates: string;
    supplyChainEffects: string;
    psychoLogicReframing: string;
}

export interface AlchemistInsights {
    trojanHorse: string;
    costOfInaction: string;
}

export interface NewsletterCampaign {
    style: 'Twilio' | 'Authority' | 'Director';
    bestFor: string;
    vibe: string;
    subject: string;
    body: string;
}

export interface WinLossItem {
    industry: string;
    wonVol: string; // e.g. "████ ($50k)"
    lostVol: string; // e.g. "██ ($10k)"
    winRate: string;
    insight: string;
}

export interface SearchIntent {
    keyword: string;
    volume: string;
}

export interface IndustryCard {
    industryName: string;
    searchIntent: SearchIntent[];
    searchInsight: string;
    products: { name: string; why: string }[];
    winBackHook: string;
}

export interface BigFish {
    target: string;
    companyIntelligence: {
        size: string;
        linkedInInsight: string;
    };
    recoveryAction: string;
}

export interface IndustryAvatar {
    industryName: string;
    buyerProfile: {
        roleArchetype: string;
        demographicSkew: string;
        discProfile: string;
    };
    psychographics: {
        primaryMotivation: string;
        killFactor: string;
    };
    communicationCheatSheet: {
        preferredTone: string;
        buzzwordsToUse: string[];
        buzzwordsToAvoid: string[];
    };
    digitalWateringHole: {
        linkedInBehavior: string;
        contentAction: string;
        bestTimeToPost: string;
    };
}

// New Type: Top 10 Industry Pulse
export interface IndustryPulse {
    industryName: string;
    emoji: string;
    psychographicSnapshot: {
        buyerPersona: string;
        decisionDriver: string;
    };
    seasonalProductStrategy: {
        productRecommendation: string;
        theWhyNow: string;
    };
    targetingIntelligence: {
        whaleTargets: string;
        ghostTargets: string;
    };
}

// New Type: Strategic Outreach Suite
export interface OutreachVariation {
    industry: 'Government' | 'Education' | 'Corporate' | 'Mining';
    subject: string;
    tone: string;
    draftBody: string;
    hook?: string;
}

export interface PredictorAnalysis {
    mode: 'SINGLE' | 'COMPARATIVE';
    timeframeSummary: string;
    
    industrySplit?: IndustrySplitItem[];
    industrySplitSummary?: string; 
    spendPattern?: SpendPattern;
    
    // New External Intelligence field
    externalIntelligence?: ExternalIntelligence;

    timelineAnalysis?: TimelineAnalysis;
    externalData?: ExternalDataDeepDive; // Keeping for legacy/specific predictor prompts
    preSuasionCampaigns?: {
        anniversary: EmailDraft;
        preEmptive: EmailDraft;
        newEra: EmailDraft;
    };
    alchemistInsights?: AlchemistInsights;

    newsletterCampaigns?: NewsletterCampaign[];
    executionTiming?: {
        bestTime: string;
        reason: string;
    };
    
    comparativeAnalysis?: ComparativeAnalysis;
    multiTimelineAnalysis?: {
        growthSector: string;
        dropOff: string;
        macroConnection: string;
    };
    highImpactRadar?: {
        vipAlert: string[];
        churnRisk: string[];
        action: string;
    };
    demographicProfile?: {
        targetRole: string;
        recruitmentProfile: {
            demographic: string;
            dailyReality: string;
        };
        engagementTrigger: string;
    };

    // New: Win/Loss & Intelligence Fields
    winLossHeatmap?: WinLossItem[];
    lostRevenueBucket?: {
        total: string;
        driver: string;
    };
    industryDeepDives?: IndustryCard[];
    bigFish?: BigFish;
    recoveryStrategies?: {
        fixedIt: EmailDraft;
        handwritten: string;
    };
    
    // New: Industry Avatar & Psychographics
    industryAvatars?: IndustryAvatar[];
    
    // NEW FIELDS
    top10IndustryPulse?: IndustryPulse[];
    strategicOutreachSuite?: {
        mode: string;
        variations: OutreachVariation[];
    };
}

export interface GifFrame {
    visual: string;
    textOverlay: string;
    animation: string;
}

export interface QuickVisualStrategy {
    twilioHook: string;
    visualPsychology: {
        vibe: string;
        colorTheory: string;
        deskRealEstate: string;
    };
    videoScript: {
        timestamp: string;
        visual: string;
    }[];
    gifBlueprint?: {
        frame1: GifFrame;
        frame2: GifFrame;
        frame3: GifFrame;
    };
    productBreakdown: {
        item: string;
        benefit: string;
    }[];
}

export type PresentationMode = 'QUICK_VISUAL' | 'PROJECT_SLIDER';

export interface PresentationRequest {
    clientName: string;
    projectName: string;
    targetContact: string;
    projectContext: string;
    externalDataSummary?: string;
    productList: string;
    mode: PresentationMode;
    clientDescription?: string;
    strategySummary?: string; 
    logoBase64?: string;
    handoverPacket?: HandoverPacket; // Strict structured input
}

export interface PresentationSlide {
  type: 'customer' | 'internal';
  title: string;
  subtitle?: string;
  generatedImageUrl?: string; // New: Store the AI generated visual for this slide
  
  copySection?: {
    heading: string;
    body: string;
    highlight?: string;
  };
  visualSection?: {
    description: string;
    specs: string;
  };

  internalDetails?: {
      projectName: string;
      strategySummary: string;
      vibeCheck: string;
      merchSignal: string;
      nextAction: string;
  }
}

export interface PresentationOutput {
    slides: PresentationSlide[];
    imagePrompts: { productName: string, prompt: string }[];
}
