
import React, { useState, useRef } from 'react';
import { loadPdf, renderPageToImage } from './services/pdfService';
import { analyzePage } from './services/geminiService';
import { generatePptx } from './services/pptxService';
import { ConversionStatus, PageAnalysis } from './types';
import { FileUp, FileType, CheckCircle, AlertCircle, Loader2, XCircle, Download, Presentation } from 'lucide-react';

const App: React.FC = () => {
  const [status, setStatus] = useState<ConversionStatus>(ConversionStatus.IDLE);
  const [progress, setProgress] = useState({ current: 0, total: 0 });
  const [error, setError] = useState<string | null>(null);
  const [downloadUrl, setDownloadUrl] = useState<string | null>(null);
  const [fileName, setFileName] = useState<string>('');
  
  const isCancelledRef = useRef(false);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const handleFileUpload = async (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (!file) return;

    // Reset state for new upload
    setFileName(file.name);
    setError(null);
    setDownloadUrl(null);
    isCancelledRef.current = false;
    
    try {
      setStatus(ConversionStatus.LOADING_PDF);
      const pdf = await loadPdf(file);
      
      if (isCancelledRef.current) return;

      const totalPages = pdf.numPages;
      setProgress({ current: 0, total: totalPages });
      
      const analyses: PageAnalysis[] = [];
      setStatus(ConversionStatus.ANALYZING);

      for (let i = 1; i <= totalPages; i++) {
        // Immediate check before starting a page
        if (isCancelledRef.current) return;

        setProgress(prev => ({ ...prev, current: i }));
        
        // Step 1: Render page to image
        const pageImg = await renderPageToImage(pdf, i);
        
        // Check after async render
        if (isCancelledRef.current) return;
        
        // Step 2: AI analysis
        const analysis = await analyzePage(pageImg.dataUrl, i, pageImg.width, pageImg.height);
        
        // Check after long-running AI analysis
        if (isCancelledRef.current) return;
        
        analyses.push(analysis);
      }

      // Step 3: Generate PPTX
      setStatus(ConversionStatus.GENERATING);
      const pptxBlob = await generatePptx(analyses);
      
      if (isCancelledRef.current) return;

      const url = URL.createObjectURL(pptxBlob);
      setDownloadUrl(url);
      setStatus(ConversionStatus.COMPLETED);

    } catch (err: any) {
      if (isCancelledRef.current) return;
      console.error(err);
      setError(err.message || 'An error occurred during conversion.');
      setStatus(ConversionStatus.ERROR);
    } finally {
      // Clear file input so the same file can be uploaded again if needed
      if (fileInputRef.current) {
        fileInputRef.current.value = '';
      }
    }
  };

  const cancelConversion = () => {
    isCancelledRef.current = true;
    setStatus(ConversionStatus.CANCELLED);
  };

  const reset = () => {
    isCancelledRef.current = false;
    setStatus(ConversionStatus.IDLE);
    setProgress({ current: 0, total: 0 });
    setDownloadUrl(null);
    setError(null);
  };

  return (
    <div className="min-h-screen bg-gradient-to-br from-indigo-50 via-white to-slate-100 p-6 md:p-12">
      <header className="max-w-4xl mx-auto mb-12 flex items-center gap-3">
        <div className="bg-indigo-600 p-2 rounded-lg text-white shadow-lg">
          <Presentation size={32} />
        </div>
        <div>
          <h1 className="text-3xl font-extrabold text-slate-800 tracking-tight">VisionPDF <span className="text-indigo-600">to PPTX</span></h1>
          <p className="text-slate-500 font-medium">Smart conversion using Gemini Vision AI</p>
        </div>
      </header>

      <main className="max-w-4xl mx-auto">
        <div className="bg-white rounded-2xl shadow-xl border border-slate-200 overflow-hidden min-h-[400px] flex flex-col justify-center">
          {status === ConversionStatus.IDLE && (
            <div className="p-12 text-center">
              <label className="group block border-2 border-dashed border-slate-300 rounded-xl p-16 cursor-pointer hover:border-indigo-400 hover:bg-indigo-50/50 transition-all duration-300">
                <input 
                  type="file" 
                  className="hidden" 
                  accept=".pdf" 
                  onChange={handleFileUpload} 
                  ref={fileInputRef}
                />
                <div className="flex flex-col items-center gap-4">
                  <div className="bg-indigo-100 p-4 rounded-full text-indigo-600 group-hover:scale-110 transition-transform">
                    <FileUp size={48} />
                  </div>
                  <div>
                    <span className="text-xl font-bold text-slate-700 block">Click or Drag PDF here</span>
                    <span className="text-slate-400">Supported format: .pdf</span>
                  </div>
                </div>
              </label>
            </div>
          )}

          {(status === ConversionStatus.LOADING_PDF || status === ConversionStatus.ANALYZING || status === ConversionStatus.GENERATING) && (
            <div className="p-12">
              <div className="flex flex-col items-center gap-6">
                <div className="relative">
                  <div className="w-24 h-24 rounded-full border-4 border-slate-100 animate-pulse"></div>
                  <div className="absolute inset-0 flex items-center justify-center text-indigo-600">
                    <Loader2 size={40} className="animate-spin" />
                  </div>
                </div>
                
                <div className="text-center">
                  <h2 className="text-2xl font-bold text-slate-800 mb-2">
                    {status === ConversionStatus.LOADING_PDF && 'Loading Document...'}
                    {status === ConversionStatus.ANALYZING && `Analyzing Page ${progress.current} of ${progress.total}`}
                    {status === ConversionStatus.GENERATING && 'Generating PPTX Slides...'}
                  </h2>
                  <p className="text-slate-500">
                    {status === ConversionStatus.ANALYZING 
                      ? "AI is extracting text, images, and formulas with high precision."
                      : "Hang tight, we're working on your file."}
                  </p>
                </div>

                <div className="w-full max-w-md">
                  <div className="h-3 w-full bg-slate-100 rounded-full overflow-hidden mb-2">
                    <div 
                      className="h-full bg-indigo-600 transition-all duration-500 rounded-full" 
                      style={{ width: `${progress.total > 0 ? (progress.current / progress.total) * 100 : 0}%` }}
                    ></div>
                  </div>
                  <div className="flex justify-between text-xs font-bold text-slate-400 uppercase tracking-wider">
                    <span>Progress</span>
                    <span>{progress.total > 0 ? Math.round((progress.current / progress.total) * 100) : 0}%</span>
                  </div>
                </div>

                <button 
                  onClick={cancelConversion}
                  className="mt-4 px-6 py-2 rounded-lg border border-red-200 text-red-600 font-bold flex items-center gap-2 hover:bg-red-50 transition-colors"
                >
                  <XCircle size={18} />
                  Stop Conversion
                </button>
              </div>
            </div>
          )}

          {status === ConversionStatus.COMPLETED && (
            <div className="p-12 text-center">
              <div className="bg-emerald-100 text-emerald-600 w-20 h-20 rounded-full flex items-center justify-center mx-auto mb-6">
                <CheckCircle size={48} />
              </div>
              <h2 className="text-3xl font-bold text-slate-800 mb-2">Conversion Complete!</h2>
              <p className="text-slate-500 mb-8">Successfully processed {progress.total} pages from {fileName}</p>
              
              <div className="flex flex-col sm:flex-row gap-4 justify-center">
                <a 
                  href={downloadUrl!} 
                  download={fileName.replace('.pdf', '.pptx')}
                  className="bg-indigo-600 text-white px-8 py-4 rounded-xl font-bold flex items-center justify-center gap-3 hover:bg-indigo-700 shadow-lg shadow-indigo-200 transition-all"
                >
                  <Download size={20} />
                  Download PPTX
                </a>
                <button 
                  onClick={reset}
                  className="bg-slate-100 text-slate-600 px-8 py-4 rounded-xl font-bold hover:bg-slate-200 transition-colors"
                >
                  Convert Another File
                </button>
              </div>
            </div>
          )}

          {(status === ConversionStatus.ERROR || status === ConversionStatus.CANCELLED) && (
            <div className="p-12 text-center">
              <div className={`w-20 h-20 rounded-full flex items-center justify-center mx-auto mb-6 ${status === ConversionStatus.CANCELLED ? 'bg-amber-100 text-amber-600' : 'bg-red-100 text-red-600'}`}>
                {status === ConversionStatus.CANCELLED ? <XCircle size={48} /> : <AlertCircle size={48} />}
              </div>
              <h2 className="text-3xl font-bold text-slate-800 mb-2">
                {status === ConversionStatus.CANCELLED ? 'Conversion Stopped' : 'Conversion Failed'}
              </h2>
              <p className="text-slate-500 mb-8 max-w-md mx-auto">
                {status === ConversionStatus.CANCELLED 
                  ? "The process was cancelled by the user." 
                  : error}
              </p>
              <button 
                onClick={reset}
                className="bg-indigo-600 text-white px-8 py-4 rounded-xl font-bold hover:bg-indigo-700 transition-all"
              >
                Try Again
              </button>
            </div>
          )}
        </div>

        <section className="mt-16 grid grid-cols-1 md:grid-cols-3 gap-8">
          <FeatureCard 
            icon={<FileType className="text-indigo-500" />}
            title="High Fidelity"
            desc="Maintains visual accuracy by using high-resolution page captures as slide backgrounds."
          />
          <FeatureCard 
            icon={<Presentation className="text-purple-500" />}
            title="AI Smart Layering"
            desc="Gemini AI detects text, layouts, and formulas to create editable overlay elements."
          />
          <FeatureCard 
            icon={<CheckCircle className="text-emerald-500" />}
            title="LaTeX Ready"
            desc="Recognizes complex mathematical formulas and converts them to formatted text blocks."
          />
        </section>
      </main>

      <footer className="max-w-4xl mx-auto mt-20 pb-12 border-t border-slate-200 pt-8 flex flex-col md:flex-row justify-between items-center text-slate-400 text-sm gap-4">
        <p>© 2024 VisionPDF Converter. Powered by Google Gemini.</p>
        <div className="flex gap-6">
          <span className="hover:text-slate-600 cursor-pointer">Privacy</span>
          <span className="hover:text-slate-600 cursor-pointer">Terms</span>
          <span className="hover:text-slate-600 cursor-pointer">Contact</span>
        </div>
      </footer>
    </div>
  );
};

interface FeatureCardProps {
  icon: React.ReactNode;
  title: string;
  desc: string;
}

const FeatureCard: React.FC<FeatureCardProps> = ({ icon, title, desc }) => (
  <div className="bg-white p-8 rounded-2xl shadow-sm border border-slate-100 hover:shadow-md transition-shadow">
    <div className="mb-4">{icon}</div>
    <h3 className="text-lg font-bold text-slate-800 mb-2">{title}</h3>
    <p className="text-slate-500 text-sm leading-relaxed">{desc}</p>
  </div>
);

export default App;
