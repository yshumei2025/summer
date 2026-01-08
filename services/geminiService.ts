
import { GoogleGenAI, Type } from "@google/genai";
import { PageAnalysis, ElementType } from "../types";

const ai = new GoogleGenAI({ apiKey: process.env.API_KEY });

const ANALYSIS_SCHEMA = {
  type: Type.OBJECT,
  properties: {
    elements: {
      type: Type.ARRAY,
      items: {
        type: Type.OBJECT,
        properties: {
          type: {
            type: Type.STRING,
            description: "The type of element: text, image, formula, header, or footer.",
          },
          content: {
            type: Type.STRING,
            description: "The textual content. For formulas, use LaTeX. For images, provide a short description.",
          },
          box: {
            type: Type.OBJECT,
            properties: {
              ymin: { type: Type.NUMBER },
              xmin: { type: Type.NUMBER },
              ymax: { type: Type.NUMBER },
              xmax: { type: Type.NUMBER },
            },
            required: ["ymin", "xmin", "ymax", "xmax"],
            description: "Normalized bounding box [0, 1000]. MUST be very tight around the element.",
          },
        },
        required: ["type", "content", "box"],
      },
    },
  },
  required: ["elements"],
};

export const analyzePage = async (
  base64Image: string,
  pageNumber: number,
  width: number,
  height: number
): Promise<PageAnalysis> => {
  const model = "gemini-3-flash-preview";
  const imageData = base64Image.split(',')[1];

  const prompt = `Analyze this PDF slide image for high-quality PPT conversion. 
  1. Identify every text block, header, footer, mathematical formula, and significant image/graphic.
  2. For each element, provide a VERY PRECISE bounding box that strictly contains only that element.
  3. Extract the text exactly as it appears. 
  4. Convert all mathematical equations to LaTeX.
  5. Important: Your bounding boxes will be used to remove these elements from the background image, so ensure they cover the entire element but nothing more.`;

  const response = await ai.models.generateContent({
    model,
    contents: {
      parts: [
        { inlineData: { data: imageData, mimeType: "image/png" } },
        { text: prompt }
      ]
    },
    config: {
      responseMimeType: "application/json",
      responseSchema: ANALYSIS_SCHEMA,
      temperature: 0.1, // Lower temperature for more consistent structural output
    }
  });

  const result = JSON.parse(response.text);
  
  return {
    pageNumber,
    elements: result.elements,
    imageData: base64Image,
    width,
    height
  };
};
