
import { PageAnalysis, ElementType } from "../types";
import pptxgen from "pptxgenjs";

/**
 * Helper to process the background image: 
 * Removes (masks) areas where foreground elements were detected.
 */
const getCleanedBackground = async (page: PageAnalysis): Promise<string> => {
  return new Promise((resolve) => {
    const img = new Image();
    img.onload = () => {
      const canvas = document.createElement('canvas');
      const ctx = canvas.getContext('2d');
      if (!ctx) {
        resolve(page.imageData);
        return;
      }

      canvas.width = img.width;
      canvas.height = img.height;
      ctx.drawImage(img, 0, 0);

      // Mask out all identified elements from the background
      page.elements.forEach(el => {
        const { ymin, xmin, ymax, xmax } = el.box;
        
        // Convert normalized 0-1000 to actual pixel coordinates
        const px = (xmin / 1000) * canvas.width;
        const py = (ymin / 1000) * canvas.height;
        const pw = ((xmax - xmin) / 1000) * canvas.width;
        const ph = ((ymax - ymin) / 1000) * canvas.height;

        // Sample background color from the top-left edge of the box
        const sampleData = ctx.getImageData(Math.max(0, px - 2), Math.max(0, py - 2), 1, 1).data;
        ctx.fillStyle = `rgb(${sampleData[0]}, ${sampleData[1]}, ${sampleData[2]})`;
        
        // Fill the area to "remove" the text/image from background
        ctx.fillRect(px, py, pw, ph);
      });

      resolve(canvas.toDataURL('image/png'));
    };
    img.src = page.imageData;
  });
};

/**
 * Helper to crop a specific element as an image
 */
const cropElementImage = (originalBase64: string, box: any): Promise<string> => {
  return new Promise((resolve) => {
    const img = new Image();
    img.onload = () => {
      const canvas = document.createElement('canvas');
      const ctx = canvas.getContext('2d');
      if (!ctx) { resolve(''); return; }

      const px = (box.xmin / 1000) * img.width;
      const py = (box.ymin / 1000) * img.height;
      const pw = ((box.xmax - box.xmin) / 1000) * img.width;
      const ph = ((box.ymax - box.ymin) / 1000) * img.height;

      canvas.width = pw;
      canvas.height = ph;
      ctx.drawImage(img, px, py, pw, ph, 0, 0, pw, ph);
      resolve(canvas.toDataURL('image/png'));
    };
    img.src = originalBase64;
  });
};

export const generatePptx = async (analyses: PageAnalysis[]): Promise<Blob> => {
  const PptxClass = (pptxgen as any).default || pptxgen;
  const pptx = new PptxClass();
  
  pptx.layout = 'LAYOUT_16x9';
  
  for (const page of analyses) {
    const slide = pptx.addSlide();
    
    // 1. Process and add CLEANED background image (text/images removed)
    const cleanedBg = await getCleanedBackground(page);
    slide.addImage({
      data: cleanedBg,
      x: 0, y: 0, w: '100%', h: '100%',
    });

    // 2. Add elements as separate layers on top
    for (const el of page.elements) {
      const { ymin, xmin, ymax, xmax } = el.box;
      
      const x = (xmin / 10) + '%';
      const y = (ymin / 10) + '%';
      const w = ((xmax - xmin) / 10) + '%';
      const h = ((ymax - ymin) / 10) + '%';

      if (el.type === ElementType.TEXT || el.type === ElementType.FORMULA || el.type === ElementType.HEADER || el.type === ElementType.FOOTER) {
        // Add as editable text
        slide.addText(el.content, {
          x, y, w, h,
          fontSize: 14,
          color: '000000',
          fill: { color: 'FFFFFF', transparency: 100 }, 
          valign: 'middle',
          align: 'left',
          autoFit: true,
          breakLine: true
        });
      } else if (el.type === ElementType.IMAGE) {
        // Add as separate image layer
        const croppedImg = await cropElementImage(page.imageData, el.box);
        if (croppedImg) {
          slide.addImage({
            data: croppedImg,
            x, y, w, h
          });
        }
      }
    }
  }

  const buffer = await pptx.write('blob');
  return buffer as Blob;
};
