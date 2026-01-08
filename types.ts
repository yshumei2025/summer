
export enum ElementType {
  TEXT = 'text',
  IMAGE = 'image',
  FORMULA = 'formula',
  HEADER = 'header',
  FOOTER = 'footer'
}

export interface BoundingBox {
  ymin: number; // 0-1000
  xmin: number; // 0-1000
  ymax: number; // 0-1000
  xmax: number; // 0-1000
}

export interface PageElement {
  type: ElementType;
  content: string;
  box: BoundingBox;
}

export interface PageAnalysis {
  pageNumber: number;
  elements: PageElement[];
  imageData: string; // Base64 image of the page
  width: number;
  height: number;
}

export enum ConversionStatus {
  IDLE = 'IDLE',
  LOADING_PDF = 'LOADING_PDF',
  ANALYZING = 'ANALYZING',
  GENERATING = 'GENERATING',
  COMPLETED = 'COMPLETED',
  CANCELLED = 'CANCELLED',
  ERROR = 'ERROR'
}
