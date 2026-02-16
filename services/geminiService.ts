import { GoogleGenAI, Type } from "@google/genai";
import { SYSTEM_PROMPT } from "../constants";
import { HealthStatus, DetectionResult } from "../types";

const ai = new GoogleGenAI({ apiKey: process.env.API_KEY });

/**
 * Checks the connectivity and availability of the Gemini API.
 */
export async function checkGeminiStatus(): Promise<boolean> {
  try {
    const response = await ai.models.generateContent({
      model: 'gemini-3-flash-preview',
      contents: 'ping',
    });
    return !!response.text;
  } catch (error) {
    console.error("API Connection check failed:", error);
    return false;
  }
}

// Using gemini-3-pro-preview for complex reasoning task (veterinary diagnostics)
export async function analyzePigHealth(
  base64Images: string | string[], 
  language: 'en' | 'th' = 'en'
): Promise<Partial<DetectionResult>> {
  try {
    const images = Array.isArray(base64Images) ? base64Images : [base64Images];
    
    // Prepare multi-part content
    const parts: any[] = images.map(img => ({
      inlineData: { 
        mimeType: 'image/jpeg', 
        data: img.split(',')[1] || img 
      }
    }));

    // Add prompt part
    parts.push({ 
      text: `Perform full clinical diagnostic and pixel-level spatial segmentation for these pig health frames. Trace every lesion boundary precisely with polygons. Identify pathology boundaries in 0-1000 normalized coordinates. Provide aggregate analysis in ${language === 'en' ? 'English' : 'Thai'}.` 
    });

    const response = await ai.models.generateContent({
      model: 'gemini-3-pro-preview',
      contents: {
        parts: parts
      },
      config: {
        systemInstruction: SYSTEM_PROMPT,
        responseMimeType: "application/json",
        responseSchema: {
          type: Type.OBJECT,
          properties: {
            status: { type: Type.STRING, description: 'Healthy or Ill' },
            detectedDiseases: { type: Type.ARRAY, items: { type: Type.STRING } },
            detectedRegions: {
              type: Type.ARRAY,
              items: {
                type: Type.OBJECT,
                properties: {
                  box_2d: { type: Type.ARRAY, items: { type: Type.NUMBER }, description: '[ymin, xmin, ymax, xmax] 0-1000' },
                  polygon: { 
                    type: Type.ARRAY, 
                    items: { 
                      type: Type.ARRAY, 
                      items: { type: Type.NUMBER },
                      description: '[y, x] coordinate point'
                    }, 
                    description: 'Sequential points tracing the pathological boundary' 
                  },
                  label: { type: Type.STRING }
                },
                required: ["box_2d", "polygon", "label"]
              }
            },
            confidence: { type: Type.NUMBER },
            aiAnalysis: { type: Type.STRING }
          },
          required: ["status", "detectedDiseases", "confidence", "aiAnalysis"]
        }
      }
    });

    const result = JSON.parse(response.text || '{}');
    return {
      status: result.status as HealthStatus,
      detectedDiseases: result.detectedDiseases || [],
      detectedRegions: result.detectedRegions || [],
      confidence: result.confidence || 0,
      aiAnalysis: result.aiAnalysis || ''
    };
  } catch (error) {
    console.error("Gemini analysis error:", error);
    throw error;
  }
}