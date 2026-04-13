
import { jsPDF } from "jspdf";
import { VisionBoardData, ProductDetails, PresentationSlide, ClientProfile, StrategyPoint, DeepDiveAnalysis, PredictorAnalysis, ExternalIntelligence, ClientRealityBanner } from "../types";

// --- HELPERS ---

// Helper: Create a fallback image for the logo if missing
const createTextLogo = (text: string, width: number, height: number): string => {
    const canvas = document.createElement('canvas');
    canvas.width = width * 2; // Retina
    canvas.height = height * 2;
    const ctx = canvas.getContext('2d');
    if (ctx) {
        ctx.scale(2, 2);
        ctx.fillStyle = 'transparent'; // Transparent background
        ctx.clearRect(0, 0, width, height);
        ctx.fillStyle = '#ffffff';
        ctx.font = 'bold 16px sans-serif';
        ctx.textAlign = 'left';
        ctx.textBaseline = 'middle';
        ctx.fillText(text, 0, height / 2);
    }
    return canvas.toDataURL('image/png');
};

// Helper: Convert buffer to base64
const arrayBufferToBase64 = (buffer: ArrayBuffer): string => {
    let binary = '';
    const bytes = new Uint8Array(buffer);
    const len = bytes.byteLength;
    for (let i = 0; i < len; i++) {
        binary += String.fromCharCode(bytes[i]);
    }
    return window.btoa(binary);
};

// Helper: Convert Hex to RGB
const hexToRgb = (hex: string) => {
  const result = /^#?([a-f\d]{2})([a-f\d]{2})([a-f\d]{2})$/i.exec(hex);
  return result ? {
    r: parseInt(result[1], 16),
    g: parseInt(result[2], 16),
    b: parseInt(result[3], 16)
  } : { r: 0, g: 43, b: 69 }; // Default Navy
}

// Helper: Fetch and load Noto Sans font
const loadCustomFonts = async (doc: jsPDF): Promise<string> => {
    try {
        const regularUrl = "https://raw.githubusercontent.com/googlefonts/noto-fonts/main/hinted/ttf/NotoSans/NotoSans-Regular.ttf";
        const boldUrl = "https://raw.githubusercontent.com/googlefonts/noto-fonts/main/hinted/ttf/NotoSans/NotoSans-Bold.ttf";

        const [regRes, boldRes] = await Promise.all([
            fetch(regularUrl),
            fetch(boldUrl)
        ]);

        if (!regRes.ok || !boldRes.ok) throw new Error("Failed to fetch fonts");

        const regBuf = await regRes.arrayBuffer();
        const boldBuf = await boldRes.arrayBuffer();

        const regB64 = arrayBufferToBase64(regBuf);
        const boldB64 = arrayBufferToBase64(boldBuf);

        doc.addFileToVFS("NotoSans-Regular.ttf", regB64);
        doc.addFileToVFS("NotoSans-Bold.ttf", boldB64);

        doc.addFont("NotoSans-Regular.ttf", "NotoSans", "normal");
        doc.addFont("NotoSans-Bold.ttf", "NotoSans", "bold");

        return "NotoSans";
    } catch (e) {
        console.warn("Could not load Noto Sans, falling back to Helvetica", e);
        return "helvetica";
    }
};

const drawImageScaled = async (doc: jsPDF, url: string, x: number, y: number, w: number, h: number, fit: 'cover' | 'contain' = 'cover') => {
    if (!url || w <= 0 || h <= 0 || isNaN(x) || isNaN(y) || isNaN(w) || isNaN(h)) {
        return;
    }

    try {
        const img = new Image();
        img.src = url;
        await new Promise((resolve, reject) => {
            img.onload = resolve;
            img.onerror = reject;
        });

        const mimeType = url.match(/data:([^;]*);/)?.[1] || "image/jpeg";
        const format = mimeType === "image/png" ? "PNG" : "JPEG";

        const imgRatio = img.width / img.height;
        const targetRatio = w / h;

        let drawW, drawH, drawX, drawY;

        if (fit === 'cover') {
            if (imgRatio > targetRatio) {
                drawH = h;
                drawW = h * imgRatio;
                drawY = y;
                drawX = x + (w - drawW) / 2;
            } else {
                drawW = w;
                drawH = w / imgRatio;
                drawX = x;
                drawY = y + (h - drawH) / 2;
            }
        } else {
            if (imgRatio > targetRatio) {
                drawW = w;
                drawH = w / imgRatio;
                drawX = x;
                drawY = y + (h - drawH) / 2;
            } else {
                drawH = h;
                drawW = h * imgRatio;
                drawY = y;
                drawX = x + (w - drawW) / 2;
            }
        }

        doc.saveGraphicsState();
        try {
            doc.rect(x, y, w, h, "clip");
            doc.addImage(url, format, drawX, drawY, drawW, drawH, undefined, "FAST");
        } catch (innerE) {
            console.warn("Inner drawing error", innerE);
        } finally {
            doc.restoreGraphicsState();
        }
    } catch (e) {
        // Silent fail or placeholder
    }
};

// Helper: Measure text block height to auto-expand boxes
const measureTextBlock = (doc: jsPDF, text: string, width: number, fontSize: number, lineHeight: number = 5): number => {
    doc.setFontSize(fontSize);
    const splitText = doc.splitTextToSize(text || '', width);
    return splitText.length * lineHeight;
};

// Helper: Draw Wrapped Text and return Y end
const drawWrappedText = (doc: jsPDF, text: string, x: number, y: number, width: number, fontSize: number, color: {r:number,g:number,b:number}, fontStyle: 'normal'|'bold' = 'normal', lineHeight: number = 5): number => {
    doc.setFontSize(fontSize);
    doc.setTextColor(color.r, color.g, color.b);
    // @ts-ignore
    doc.setFont(undefined, fontStyle); 
    
    const splitText = doc.splitTextToSize(text || '', width);
    doc.text(splitText, x, y);
    
    return y + (splitText.length * lineHeight);
};

// --- PDF GENERATORS ---

export const generateVisionBoardPDF = async (
  data: VisionBoardData,
  imageUrl: string
) => {
  const doc = new jsPDF({ orientation: "portrait", unit: "mm", format: "a4" });
  const fontName = await loadCustomFonts(doc);
  const pageWidth = doc.internal.pageSize.getWidth();
  const pageHeight = doc.internal.pageSize.getHeight();
  const imageSize = pageWidth;

  await drawImageScaled(doc, imageUrl, 0, 0, imageSize, imageSize, 'cover');

  const footerY = imageSize;
  const footerHeight = pageHeight - imageSize; 
  const themeRgb = hexToRgb(data.themeColor || '#002B45');
  doc.setFillColor(themeRgb.r, themeRgb.g, themeRgb.b); 
  doc.rect(0, footerY, pageWidth, footerHeight, "F");
  doc.setDrawColor(255, 255, 255); 
  doc.setLineWidth(0.5);
  doc.line(0, footerY, pageWidth, footerY);

  if (data.watermarkBase64) {
       await drawImageScaled(doc, data.watermarkBase64, pageWidth - 100, footerY + 5, 90, 80, 'contain');
  }

  doc.setTextColor(255, 255, 255);
  const titleY = footerY + 20;
  doc.setFont(fontName, "normal"); 
  doc.setFontSize(32);
  const splitTitle = doc.splitTextToSize(data.productName || "Vision Board", pageWidth - 20);
  doc.text(splitTitle, 10, titleY);

  const contentStartY = titleY + 20;
  doc.setFontSize(10);
  const colWidth = 60;
  
  let curX = 10;
  doc.setFont(fontName, "bold");
  doc.text("CLIENT", curX, contentStartY);
  doc.setFont(fontName, "normal");
  doc.text(data.clientName || "", curX, contentStartY + 5);
  doc.text(data.clientContact || "", curX, contentStartY + 10);

  curX += colWidth;
  doc.setFont(fontName, "bold");
  doc.text("FEATURES", curX, contentStartY);
  doc.setFont(fontName, "normal");
  let fY = contentStartY + 5;
  if(data.keyFeatures && data.keyFeatures.length > 0) {
      data.keyFeatures.slice(0, 3).forEach(f => {
          doc.text(`• ${f}`, curX, fY);
          fY += 5;
      });
  }

  curX += colWidth;
  doc.setFont(fontName, "bold");
  doc.text("TECHNICAL SPECS", curX, contentStartY);
  doc.setFont(fontName, "normal");
  
  let specY = contentStartY + 5;
  if(data.decorationType) { doc.text(`Print: ${data.decorationType}`, curX, specY); specY += 5; }
  if(data.decorationPosition) { doc.text(`Pos: ${data.decorationPosition}`, curX, specY); specY += 5; }
  if(data.productDimensions) { doc.text(`Size: ${data.productDimensions}`, curX, specY); }

  if (data.logoBase64) {
      await drawImageScaled(doc, data.logoBase64, 10, pageHeight - 25, 50, 15, 'contain');
  } else {
      doc.setFontSize(10);
      doc.text("Promotion Products", 10, pageHeight - 15);
  }

  const safeName = (data.clientName || "VisionBoard").replace(/[^a-z0-9]/gi, '_');
  doc.save(`${safeName}_VisionBoard.pdf`);
};

export const generateCollectionPDF = async (
    clientName: string,
    items: { product: ProductDetails, url: string }[],
    logoBase64?: string
) => {
    const doc = new jsPDF({ orientation: "portrait", unit: "mm", format: "a4" });
    const fontName = await loadCustomFonts(doc);
    const pageWidth = doc.internal.pageSize.getWidth();
    const pageHeight = doc.internal.pageSize.getHeight();
    
    const themeColor = { r: 0, g: 43, b: 69 };

    doc.setFillColor(themeColor.r, themeColor.g, themeColor.b);
    doc.rect(0, 0, pageWidth, 40, "F");
    
    doc.setTextColor(255, 255, 255);
    doc.setFont(fontName, "bold");
    doc.setFontSize(24);
    doc.text("Product Collection", 10, 20);
    
    doc.setFontSize(12);
    doc.setFont(fontName, "normal");
    doc.text(`Prepared for: ${clientName}`, 10, 30);
    
    if (logoBase64) {
        await drawImageScaled(doc, logoBase64, pageWidth - 60, 10, 50, 20, 'contain');
    }

    let yPos = 50;
    const margin = 15;
    const cardHeight = 100;

    for (let i = 0; i < items.length; i++) {
        const item = items[i];
        if (yPos + cardHeight > pageHeight - 20) {
            doc.addPage();
            yPos = 20;
        }

        const imgSize = 80;
        await drawImageScaled(doc, item.url, margin, yPos, imgSize, imgSize, 'cover');

        const textX = margin + imgSize + 10;
        doc.setTextColor(0, 0, 0);
        
        doc.setFont(fontName, "bold");
        doc.setFontSize(16);
        doc.text(item.product.productType, textX, yPos + 10);
        
        doc.setFont(fontName, "normal");
        doc.setFontSize(10);
        doc.setTextColor(80, 80, 80);
        
        let detailY = yPos + 25;
        if (item.product.decorationPosition) {
             doc.text(`Decoration Position:`, textX, detailY);
             doc.setFont(fontName, "bold");
             doc.text(item.product.decorationPosition, textX + 40, detailY);
             doc.setFont(fontName, "normal");
             detailY += 7;
        }
        if (item.product.productDimensions) {
            doc.text(`Dimensions:`, textX, detailY);
            doc.setFont(fontName, "bold");
            doc.text(item.product.productDimensions, textX + 40, detailY);
            doc.setFont(fontName, "normal");
            detailY += 7;
        }
        doc.text("Decoration Method:", textX, detailY);
        doc.text(item.product.decorationType || "Standard Print / Engrave", textX + 40, detailY);

        yPos += cardHeight;
        if (i < items.length - 1) {
             doc.setDrawColor(220, 220, 220);
             doc.line(margin, yPos - 10, pageWidth - margin, yPos - 10);
        }
    }

    doc.setFontSize(8);
    doc.setTextColor(150, 150, 150);
    doc.text(`© ${new Date().getFullYear()} Promotion Products - Collection Generated via Lumina AI`, pageWidth / 2, pageHeight - 10, { align: "center" });

    doc.save(`${clientName.replace(/\s+/g, '_')}_Collection.pdf`);
};

export const generateStrategyPDF = async (
    strategy: StrategyPoint[],
    clientProfile: ClientProfile,
    status: string,
    intelligence?: ExternalIntelligence,
    realityBanner?: ClientRealityBanner
) => {
    const doc = new jsPDF({ orientation: "portrait", unit: "mm", format: "a4" });
    const fontName = await loadCustomFonts(doc);
    const pageWidth = doc.internal.pageSize.getWidth();
    const pageHeight = doc.internal.pageSize.getHeight();
    const margin = 15;
    const contentWidth = pageWidth - (margin * 2);

    // COLORS
    const colors = {
        bg: { r: 17, g: 24, b: 39 }, // Gray 900
        card: { r: 31, g: 41, b: 55 }, // Gray 800
        textWhite: { r: 255, g: 255, b: 255 },
        textGray: { r: 209, g: 213, b: 219 },
        blue: { r: 14, g: 165, b: 233 },
        purple: { r: 168, g: 85, b: 247 },
        amber: { r: 245, g: 158, b: 11 }
    };

    doc.setFillColor(colors.bg.r, colors.bg.g, colors.bg.b);
    doc.rect(0, 0, pageWidth, pageHeight, "F");

    // HEADER
    doc.setFillColor(0, 0, 0);
    doc.rect(0, 0, pageWidth, 35, "F");
    
    doc.setTextColor(colors.textWhite.r, colors.textWhite.g, colors.textWhite.b);
    doc.setFont(fontName, "bold");
    doc.setFontSize(22);
    doc.text("Strategic Action Plan", margin, 15);
    
    doc.setFontSize(10);
    doc.setFont(fontName, "normal");
    doc.setTextColor(colors.blue.r, colors.blue.g, colors.blue.b);
    doc.text(`CLIENT: ${clientProfile.companyName} | STATUS: ${status}`, margin, 25);
    doc.text(`DATE: ${new Date().toLocaleDateString()}`, pageWidth - margin, 25, { align: 'right' });

    let yPos = 50;

    // --- PHASE 0: CLIENT REALITY BANNER ---
    if (realityBanner) {
        // Calculate dynamic height for 3 columns
        const colW = (contentWidth - 10) / 3;
        const textW = colW - 6; // Padding
        
        // Measure Heights
        const h1 = measureTextBlock(doc, `Morning: ${realityBanner.operationalProfile.dailyGrind.morningReality}`, textW, 9) + 25; // + padding/headers
        const h2 = measureTextBlock(doc, `Kill Factor: ${realityBanner.operationalProfile.approvalPhysics.killFactor}`, textW, 9) + 25; 
        const h3 = measureTextBlock(doc, `Tone: ${realityBanner.operationalProfile.keyVibeIntel.toneGuide}`, textW, 9) + 25;
        
        const bannerHeight = Math.max(h1, h2, h3, 55); // Minimum 55mm

        // Draw Container
        doc.setFillColor(40, 20, 10); 
        doc.setDrawColor(colors.amber.r, colors.amber.g, colors.amber.b);
        doc.setLineWidth(0.5);
        doc.roundedRect(margin, yPos, contentWidth, bannerHeight, 2, 2, "FD");

        doc.setTextColor(colors.amber.r, colors.amber.g, colors.amber.b);
        doc.setFont(fontName, "bold");
        doc.setFontSize(11);
        doc.text(`OPERATIONAL PROFILE: ${realityBanner.operationalProfile.contactName.toUpperCase()}`, margin + 5, yPos + 8);

        let cx = margin + 5;
        let cy = yPos + 18;

        // Col 1
        doc.setFontSize(9);
        doc.setTextColor(255, 255, 255); doc.setFont(fontName, "bold");
        doc.text("1. THE DAILY GRIND", cx, cy);
        cy = drawWrappedText(doc, `Morning: ${realityBanner.operationalProfile.dailyGrind.morningReality}`, cx, cy + 5, textW, 9, {r:200,g:200,b:200}, 'normal', 4);
        cy = drawWrappedText(doc, `Admin: ${realityBanner.operationalProfile.dailyGrind.adminWindow}`, cx, cy + 4, textW, 9, {r:200,g:200,b:200}, 'normal', 4);
        
        // Col 2
        cx += colW; cy = yPos + 18;
        doc.setTextColor(255, 255, 255); doc.setFont(fontName, "bold");
        doc.text("2. APPROVAL PHYSICS", cx, cy);
        cy = drawWrappedText(doc, `Pref: ${realityBanner.operationalProfile.approvalPhysics.presentationPreference}`, cx, cy + 5, textW, 9, {r:200,g:200,b:200}, 'normal', 4);
        cy = drawWrappedText(doc, `Kill Factor: ${realityBanner.operationalProfile.approvalPhysics.killFactor}`, cx, cy + 4, textW, 9, {r:255,g:100,b:100}, 'normal', 4);

        // Col 3
        cx += colW; cy = yPos + 18;
        doc.setTextColor(255, 255, 255); doc.setFont(fontName, "bold");
        doc.text("3. KEY VIBE INTEL", cx, cy);
        cy = drawWrappedText(doc, `Tone: ${realityBanner.operationalProfile.keyVibeIntel.toneGuide}`, cx, cy + 5, textW, 9, {r:200,g:200,b:200}, 'normal', 4);
        cy = drawWrappedText(doc, `Device: ${realityBanner.operationalProfile.keyVibeIntel.deviceContext}`, cx, cy + 4, textW, 9, {r:200,g:200,b:200}, 'normal', 4);

        yPos += bannerHeight + 10;
    }

    // --- EXTERNAL INTELLIGENCE ---
    if (intelligence) {
        doc.setFontSize(12);
        doc.setFont(fontName, "bold");
        doc.setTextColor(colors.blue.r, colors.blue.g, colors.blue.b);
        doc.text("EXTERNAL DATA INTELLIGENCE", margin, yPos);
        yPos += 8;

        const boxW = (contentWidth - 5) / 2;
        const textW = boxW - 10;

        // Row 1: Google Trends & BOM - Measure first
        const hGT = measureTextBlock(doc, intelligence.googleTrends?.insight || '', textW, 9, 4) + 25;
        const hBOM = measureTextBlock(doc, intelligence.weatherContext?.insight || '', textW, 9, 4) + 25;
        const row1H = Math.max(hGT, hBOM, 40);

        // Draw Row 1
        const drawIntelBox = (title: string, body: string, footer: string, x: number, y: number, h: number) => {
            doc.setFillColor(colors.card.r, colors.card.g, colors.card.b);
            doc.setDrawColor(60, 60, 60);
            doc.roundedRect(x, y, boxW, h, 2, 2, "FD");
            doc.setFont(fontName, "bold"); doc.setFontSize(9); doc.setTextColor(colors.blue.r, colors.blue.g, colors.blue.b);
            doc.text(title, x + 5, y + 8);
            drawWrappedText(doc, body, x + 5, y + 14, textW, 9, colors.textWhite, 'normal', 4);
            doc.setFont(fontName, "bold"); doc.setTextColor(150, 150, 150);
            doc.text(footer, x + 5, y + h - 5);
        };

        drawIntelBox("GOOGLE TRENDS", intelligence.googleTrends?.insight || "", `Action: ${intelligence.googleTrends?.action}`, margin, yPos, row1H);
        drawIntelBox("BOM / CLIMATE", intelligence.weatherContext?.insight || "", `Pivot: ${intelligence.weatherContext?.pivot}`, margin + boxW + 5, yPos, row1H);
        yPos += row1H + 5;

        // Row 2: Jobs & Industry
        const hJob = measureTextBlock(doc, intelligence.jobMarket?.insight || '', textW, 9, 4) + 25;
        const hInd = measureTextBlock(doc, intelligence.industryReport?.insight || '', textW, 9, 4) + 25;
        const row2H = Math.max(hJob, hInd, 40);

        if (yPos + row2H > pageHeight - 20) { doc.addPage(); doc.setFillColor(colors.bg.r, colors.bg.g, colors.bg.b); doc.rect(0, 0, pageWidth, pageHeight, "F"); yPos = 20; }

        drawIntelBox("JOB MARKET", intelligence.jobMarket?.insight || "", "", margin, yPos, row2H);
        drawIntelBox("INDUSTRY REPORT", intelligence.industryReport?.insight || "", `Align: ${intelligence.industryReport?.alignment}`, margin + boxW + 5, yPos, row2H);
        yPos += row2H + 15;
    }

    // --- STRATEGY POINTS ---
    for (const point of strategy) {
        // Clean text
        let details = point.details;
        if(typeof details === 'object') details = JSON.stringify(details);
        details = details.replace(/\*\*/g, '').replace(/^> /gm, '');

        // Measure content
        const titleH = 15; 
        const padding = 10;
        const textW = contentWidth - 10;
        const bodyH = measureTextBlock(doc, details, textW, 10, 5);
        
        const totalH = titleH + bodyH + padding + 5;

        if (yPos + totalH > pageHeight - 20) {
            doc.addPage();
            doc.setFillColor(colors.bg.r, colors.bg.g, colors.bg.b);
            doc.rect(0, 0, pageWidth, pageHeight, "F");
            yPos = 20;
        }

        // Draw Card
        const isIntel = point.phase.includes('INTEL');
        doc.setFillColor(colors.card.r, colors.card.g, colors.card.b);
        doc.setDrawColor(isIntel ? colors.purple.r : 60, isIntel ? colors.purple.g : 60, isIntel ? colors.purple.b : 60);
        doc.setLineWidth(0.5);
        doc.roundedRect(margin, yPos, contentWidth, totalH, 2, 2, "FD");

        // Header
        doc.setFont(fontName, "bold"); doc.setFontSize(9);
        doc.setTextColor(isIntel ? colors.purple.r : colors.blue.r, isIntel ? colors.purple.g : colors.blue.g, isIntel ? colors.purple.b : colors.blue.b);
        doc.text(point.phase.toUpperCase(), margin + 5, yPos + 8);
        
        doc.setFontSize(12); doc.setTextColor(255, 255, 255);
        doc.text(point.action, margin + 5, yPos + 14);

        // Body
        drawWrappedText(doc, details, margin + 5, yPos + 22, textW, 10, colors.textGray, 'normal', 5);

        yPos += totalH + 5;
    }

    doc.save(`${(clientProfile.companyName || "Strategy").replace(/\s/g, '_')}_Strategy.pdf`);
};

export const generatePredictorPDF = async (
    analysis: PredictorAnalysis
) => {
    const doc = new jsPDF({ orientation: "portrait", unit: "mm", format: "a4" });
    const fontName = await loadCustomFonts(doc);
    const pageWidth = doc.internal.pageSize.getWidth();
    const pageHeight = doc.internal.pageSize.getHeight();
    const margin = 15;
    const contentWidth = pageWidth - (margin * 2);

    const colors = { bg: {r:17,g:24,b:39}, card: {r:31,g:41,b:55}, white: {r:255,g:255,b:255}, gray: {r:209,g:213,b:219}, purple: {r:168,g:85,b:247} };

    doc.setFillColor(colors.bg.r, colors.bg.g, colors.bg.b);
    doc.rect(0, 0, pageWidth, pageHeight, "F");
    doc.setFillColor(0, 0, 0); doc.rect(0, 0, pageWidth, 30, "F");
    
    doc.setFont(fontName, "bold"); doc.setFontSize(22); doc.setTextColor(255, 255, 255);
    doc.text("Pre-Suasion Forecast", margin, 20);
    
    let yPos = 45;

    // --- INDUSTRY AVATARS (Dynamic Grid) ---
    if (analysis.industryAvatars && analysis.industryAvatars.length > 0) {
        doc.setFontSize(12); doc.setTextColor(colors.purple.r, colors.purple.g, colors.purple.b);
        doc.text("INDUSTRY PSYCHOGRAPHICS", margin, yPos);
        yPos += 10;

        const cardW = (contentWidth - 10) / 3;
        const textW = cardW - 10;

        // 1. Measure Max Height
        let maxH = 0;
        analysis.industryAvatars.forEach(av => {
            let h = 30; // base header
            h += measureTextBlock(doc, `"${av.buyerProfile.demographicSkew}"`, textW, 9, 4) + 10;
            h += measureTextBlock(doc, av.psychographics.primaryMotivation, textW, 9, 4) + 10;
            h += measureTextBlock(doc, av.psychographics.killFactor, textW, 9, 4) + 10;
            h += 40; // Cheat sheet + footer padding
            if (h > maxH) maxH = h;
        });

        // 2. Draw Row
        let x = margin;
        analysis.industryAvatars.forEach(av => {
            doc.setFillColor(colors.card.r, colors.card.g, colors.card.b);
            doc.setDrawColor(colors.purple.r, colors.purple.g, colors.purple.b);
            doc.roundedRect(x, yPos, cardW, maxH, 2, 2, "FD");

            let cy = yPos + 8;
            doc.setFont(fontName, "bold"); doc.setFontSize(10); doc.setTextColor(255, 255, 255);
            doc.text(av.industryName.toUpperCase(), x + 5, cy);
            
            cy += 6;
            doc.setFontSize(8); doc.setTextColor(colors.gray.r, colors.gray.g, colors.gray.b);
            doc.text(av.buyerProfile.roleArchetype, x + 5, cy);

            cy += 8;
            cy = drawWrappedText(doc, `"${av.buyerProfile.demographicSkew}"`, x + 5, cy, textW, 9, colors.gray, 'normal', 4);
            
            cy += 6;
            doc.setFont(fontName, "bold"); doc.setTextColor(16, 185, 129); // Green
            doc.text("MOTIVATION:", x + 5, cy);
            cy = drawWrappedText(doc, av.psychographics.primaryMotivation, x + 5, cy + 4, textW, 9, colors.white, 'normal', 4);

            cy += 6;
            doc.setFont(fontName, "bold"); doc.setTextColor(239, 68, 68); // Red
            doc.text("KILL FACTOR:", x + 5, cy);
            cy = drawWrappedText(doc, av.psychographics.killFactor, x + 5, cy + 4, textW, 9, colors.white, 'normal', 4);

            x += cardW + 5;
        });
        yPos += maxH + 15;
    }

    doc.save(`PreSuasion_Forecast.pdf`);
};

export const generateDiscoveryPDF = async (
    data: DeepDiveAnalysis,
    clientName: string,
    location: string
) => {
    const doc = new jsPDF({ orientation: "landscape", unit: "mm", format: "a4" });
    const fontName = await loadCustomFonts(doc);
    const pageWidth = doc.internal.pageSize.getWidth();
    const pageHeight = doc.internal.pageSize.getHeight();
    const margin = 15;

    const colors = { bg: {r:17,g:24,b:39}, card: {r:31,g:41,b:55}, blue: {r:56, g:189, b:248} };

    doc.setFillColor(colors.bg.r, colors.bg.g, colors.bg.b);
    doc.rect(0, 0, pageWidth, pageHeight, "F");
    
    doc.setTextColor(255, 255, 255); doc.setFont(fontName, "bold"); doc.setFontSize(24);
    doc.text("Discovery & Deep Dive", margin, 20);
    doc.setFontSize(12); doc.setTextColor(colors.blue.r, colors.blue.g, colors.blue.b);
    doc.text(`CLIENT: ${clientName} | LOCATION: ${location}`, margin, 30);

    const colWidth = (pageWidth - (margin * 3)) / 2;
    let leftY = 45; let rightY = 45;

    // Helper for self-expanding box
    const drawDynamicBox = (title: string, content: string | string[], y: number, x: number) => {
        const text = Array.isArray(content) ? content.map(c => `• ${c}`).join('\n') : content || "";
        const textW = colWidth - 10;
        const h = measureTextBlock(doc, text, textW, 10, 5) + 25;
        
        doc.setFillColor(colors.card.r, colors.card.g, colors.card.b);
        doc.setDrawColor(60, 60, 60);
        doc.roundedRect(x, y, colWidth, h, 2, 2, "FD");
        
        doc.setFont(fontName, "bold"); doc.setTextColor(colors.blue.r, colors.blue.g, colors.blue.b);
        doc.text(title.toUpperCase(), x + 5, y + 8);
        
        drawWrappedText(doc, text, x + 5, y + 16, textW, 10, {r:209,g:213,b:219}, 'normal', 5);
        return h + 5;
    };

    if (data.strategicInsight?.marketIntelligence) leftY += drawDynamicBox("Market Insight", data.strategicInsight.marketIntelligence.keyInsight, leftY, margin);
    if (data.strategicInsight?.dayInTheLife) leftY += drawDynamicBox("Day-in-the-Life", data.strategicInsight.dayInTheLife.narrative, leftY, margin);

    const rightX = margin + colWidth + margin;
    if (data.actionableContext?.eventCalendar) {
        const cal = data.actionableContext.eventCalendar;
        const text = `Season: ${cal.seasonalFocus}\nCycle: ${cal.buyingCycles}\nEvents: ${cal.upcomingEvents.join(', ')}`;
        rightY += drawDynamicBox("Key Dates", text, rightY, rightX);
    }

    doc.save(`${clientName.replace(/\s/g, '_')}_Discovery.pdf`);
};

export const generatePresentationPDF = async (
    slides: PresentationSlide[],
    clientName: string,
    projectName: string,
    logoBase64?: string
) => {
    // Landscape A4
    const doc = new jsPDF({
        orientation: "landscape",
        unit: "mm",
        format: "a4"
    });

    const fontName = await loadCustomFonts(doc);
    const pageWidth = doc.internal.pageSize.getWidth();
    const pageHeight = doc.internal.pageSize.getHeight();
    const margin = 15;

    // PROFESSIONAL THEME
    const bgDark = { r: 17, g: 24, b: 39 }; // gray-900
    const bgHeader = { r: 0, g: 0, b: 0 }; // black
    const textWhite = { r: 255, g: 255, b: 255 };
    const textGray = { r: 209, g: 213, b: 219 }; // gray-300
    const accentColor = { r: 14, g: 165, b: 233 }; // sky-500

    for (let i = 0; i < slides.length; i++) {
        if (i > 0) doc.addPage();

        const slide = slides[i];

        // 1. Background
        if (slide.type === 'internal') {
             // Dark Blue Gradient feel for Internal
             doc.setFillColor(23, 37, 84); // dark blue
        } else {
             // Standard Dark Slate
             doc.setFillColor(bgDark.r, bgDark.g, bgDark.b);
        }
        doc.rect(0, 0, pageWidth, pageHeight, "F");

        // 2. Header Bar
        doc.setFillColor(bgHeader.r, bgHeader.g, bgHeader.b);
        doc.rect(0, 0, pageWidth, 25, "F");
        
        // Slide Number / Type Indicator
        doc.setFont(fontName, "bold");
        doc.setFontSize(9);
        doc.setTextColor(accentColor.r, accentColor.g, accentColor.b);
        doc.text(slide.type === 'internal' ? 'INTERNAL STRATEGY' : `SLIDE ${i + 1} / ${slides.length}`, margin, 16);
        
        // Project Context (Right side)
        doc.setTextColor(150, 150, 150);
        doc.setFont(fontName, "normal");
        const ctxStr = `${projectName || 'Project'} | ${clientName || 'Client'}`;
        doc.text(ctxStr, pageWidth - margin, 16, { align: "right" });

        // LOGO on Title Slide or Header
        if (logoBase64) {
            if (i === 0) {
                // Large Logo on Title Slide
                // Render later in content flow
            } else {
                // Small Logo in Header
                await drawImageScaled(doc, logoBase64, pageWidth - 50, 5, 30, 15, 'contain');
            }
        }

        // 3. Slide Title
        let cursorY = 45;
        doc.setFont(fontName, "bold");
        doc.setFontSize(28);
        doc.setTextColor(textWhite.r, textWhite.g, textWhite.b);
        const titleSplit = doc.splitTextToSize(slide.title || "Untitled Slide", pageWidth - (margin * 2));
        doc.text(titleSplit, margin, cursorY);
        cursorY += (titleSplit.length * 10);
        
        if (slide.subtitle) {
            cursorY += 2;
            doc.setFont(fontName, "normal");
            doc.setFontSize(14);
            doc.setTextColor(accentColor.r, accentColor.g, accentColor.b);
            const subSplit = doc.splitTextToSize(slide.subtitle, pageWidth - (margin * 2));
            doc.text(subSplit, margin, cursorY);
            cursorY += (subSplit.length * 7) + 5;
        }

        // 4. Logo Render for First Slide (Title Slide logic if generic)
        if (i === 0 && logoBase64 && slide.type !== 'internal') {
             await drawImageScaled(doc, logoBase64, pageWidth - 80, 40, 60, 40, 'contain');
        }

        cursorY += 15; // Gap before content

        // 5. Content Rendering
        if (slide.type === 'internal' && slide.internalDetails) {
            // INTERNAL LAYOUT
            doc.setDrawColor(accentColor.r, accentColor.g, accentColor.b);
            doc.setLineWidth(0.5);
            doc.line(margin, cursorY - 10, pageWidth - margin, cursorY - 10);

            doc.setFontSize(11);
            doc.setTextColor(textWhite.r, textWhite.g, textWhite.b);

            const details = slide.internalDetails;
            const items = [
                { l: "Project Name", v: details.projectName },
                { l: "Strategy Summary", v: details.strategySummary },
                { l: "Vibe Check", v: details.vibeCheck },
                { l: "Merch Signal", v: details.merchSignal },
                { l: "Next Action", v: details.nextAction }
            ];

            items.forEach(item => {
                // Safety check for page bottom
                if(cursorY > pageHeight - 20) { doc.addPage(); cursorY = 20; doc.setFillColor(23, 37, 84); doc.rect(0,0,pageWidth,pageHeight,"F"); }

                doc.setFont(fontName, "bold");
                doc.setTextColor(accentColor.r, accentColor.g, accentColor.b);
                doc.text((item.l || "Unknown").toUpperCase(), margin, cursorY);
                cursorY += 5;
                
                doc.setFont(fontName, "normal");
                doc.setTextColor(textGray.r, textGray.g, textGray.b);
                const val = item.v || "N/A";
                const splitText = doc.splitTextToSize(val, pageWidth - (margin * 2));
                doc.text(splitText, margin, cursorY);
                cursorY += (splitText.length * 5) + 10;
            });
        } 
        else if (slide.copySection && slide.visualSection) {
            // CUSTOMER LAYOUT (Split Column)
            const colGap = 15;
            const colWidth = (pageWidth - (margin * 2) - colGap) / 2;
            const leftX = margin;
            const rightX = margin + colWidth + colGap;
            let leftY = cursorY;
            let rightY = cursorY;

            // --- LEFT: COPY ---
            // Box
            doc.setFillColor(31, 41, 55); // Gray 800 background box
            doc.roundedRect(leftX, leftY, colWidth, 110, 3, 3, "F");
            
            leftY += 10;
            doc.setFont(fontName, "bold");
            doc.setFontSize(10);
            doc.setTextColor(accentColor.r, accentColor.g, accentColor.b);
            doc.text("CLIENT COPY / SCRIPT", leftX + 5, leftY);
            
            leftY += 10;
            doc.setFontSize(14);
            doc.setTextColor(textWhite.r, textWhite.g, textWhite.b);
            const headingStr = slide.copySection.heading || "";
            const headingSplit = doc.splitTextToSize(headingStr, colWidth - 10);
            doc.text(headingSplit, leftX + 5, leftY);
            leftY += (headingSplit.length * 6) + 5;

            doc.setFont(fontName, "normal");
            doc.setFontSize(10);
            doc.setTextColor(textGray.r, textGray.g, textGray.b);
            const bodyStr = slide.copySection.body || "";
            const bodySplit = doc.splitTextToSize(bodyStr, colWidth - 10);
            doc.text(bodySplit, leftX + 5, leftY);
            leftY += (bodySplit.length * 5) + 10;

            if (slide.copySection.highlight) {
                doc.setTextColor(168, 85, 247); // Purple highlight
                doc.setFont(fontName, "bold");
                const highlightSplit = doc.splitTextToSize(`NOTE: ${slide.copySection.highlight}`, colWidth - 10);
                doc.text(highlightSplit, leftX + 5, leftY);
            }

            // --- RIGHT: VISUAL INSTRUCTIONS ---
            // Box
            doc.setDrawColor(75, 85, 99); // Border only
            doc.setLineWidth(0.5);
            doc.roundedRect(rightX, rightY, colWidth, 110, 3, 3, "S");

            rightY += 10;
            doc.setFont(fontName, "bold");
            doc.setFontSize(10);
            doc.setTextColor(236, 72, 153); // Pinkish for visuals
            doc.text("VISUAL DIRECTION", rightX + 5, rightY);

            rightY += 10;
            doc.setTextColor(textGray.r, textGray.g, textGray.b);
            doc.text("CONCEPT:", rightX + 5, rightY);
            rightY += 5;
            doc.setFont(fontName, "normal");
            const descStr = slide.visualSection.description || "";
            const descSplit = doc.splitTextToSize(descStr, colWidth - 10);
            doc.text(descSplit, rightX + 5, rightY);
            rightY += (descSplit.length * 5) + 8;

            doc.setFont(fontName, "bold");
            doc.text("SPECS:", rightX + 5, rightY);
            rightY += 5;
            doc.setFont(fontName, "normal");
            doc.setFontSize(9);
            const specsStr = slide.visualSection.specs || "";
            const specsSplit = doc.splitTextToSize(specsStr, colWidth - 10);
            doc.text(specsSplit, rightX + 5, rightY);
            
            // PLACEHOLDER IMAGE BOX
            rightY += (specsSplit.length * 5) + 10;
            const remainingH = (cursorY + 110) - rightY - 10;
            
            // IMAGE RENDER LOGIC
            if (remainingH > 20) {
                if (slide.generatedImageUrl) {
                    // Render actual AI Image
                    await drawImageScaled(doc, slide.generatedImageUrl, rightX + 10, rightY, colWidth - 20, remainingH, 'cover');
                } else {
                    // Render Placeholder
                    doc.setDrawColor(100, 100, 100);
                    doc.setLineWidth(0.2);
                    doc.setLineDashPattern([2, 2], 0);
                    doc.rect(rightX + 10, rightY, colWidth - 20, remainingH, "S");
                    doc.setLineDashPattern([], 0); // Reset
                    
                    doc.setFontSize(8);
                    doc.setTextColor(100, 100, 100);
                    doc.text("[ PRODUCT IMAGE PLACEHOLDER ]", rightX + (colWidth/2), rightY + (remainingH/2), { align: "center" });
                }
            }
        }

        // 6. Footer
        doc.setFontSize(8);
        doc.setTextColor(75, 85, 99);
        const date = new Date().toLocaleDateString();
        doc.text(`Generated by Lumina AI | ${date}`, pageWidth / 2, pageHeight - 8, { align: "center" });
    }

    const safeName = (projectName || "Presentation").replace(/[^a-z0-9]/gi, '_');
    doc.save(`${safeName}_Presentation_Draft.pdf`);
};
