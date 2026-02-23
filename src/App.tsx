import React, { useState, useRef, useEffect } from 'react';
import { Upload, BookOpen, Image as ImageIcon, Volume2, X, Loader2 } from 'lucide-react';
import { defineWord, visualizeText, readText } from './services/gemini';
import { playPCM } from './services/audio';

type ActionState = 'idle' | 'loading' | 'success' | 'error';

export default function App() {
  const [text, setText] = useState<string>('');
  const [selectedText, setSelectedText] = useState<string>('');
  const [selectionRect, setSelectionRect] = useState<DOMRect | null>(null);
  
  const [voice, setVoice] = useState<string>('Kore');
  const [isPlaying, setIsPlaying] = useState(false);
  const audioPlayerRef = useRef<{ stop: () => void } | null>(null);

  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [sidebarContent, setSidebarContent] = useState<{ type: 'definition' | 'image', data: string } | null>(null);
  const [actionState, setActionState] = useState<ActionState>('idle');

  const textContainerRef = useRef<HTMLDivElement>(null);

  const handleFileUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      const reader = new FileReader();
      reader.onload = (e) => {
        setText(e.target?.result as string);
      };
      reader.readAsText(file);
    }
  };

  const handleSelection = () => {
    const selection = window.getSelection();
    if (selection && selection.rangeCount > 0 && selection.toString().trim().length > 0) {
      const range = selection.getRangeAt(0);
      
      // Check if selection is inside text container
      if (textContainerRef.current && textContainerRef.current.contains(range.commonAncestorContainer)) {
        const rect = range.getBoundingClientRect();
        setSelectedText(selection.toString().trim());
        setSelectionRect(rect);
        return;
      }
    }
    setSelectionRect(null);
  };

  useEffect(() => {
    document.addEventListener('selectionchange', handleSelection);
    return () => document.removeEventListener('selectionchange', handleSelection);
  }, []);

  useEffect(() => {
    const container = textContainerRef.current;
    if (container) {
      container.addEventListener('scroll', handleSelection);
      return () => container.removeEventListener('scroll', handleSelection);
    }
  }, [text]);

  const handleDefine = async () => {
    if (!selectedText) return;
    setSidebarOpen(true);
    setActionState('loading');
    setSidebarContent(null);
    try {
      const definition = await defineWord(selectedText);
      setSidebarContent({ type: 'definition', data: definition });
      setActionState('success');
    } catch (error) {
      console.error(error);
      setActionState('error');
    }
  };

  const handleVisualize = async () => {
    if (!selectedText) return;
    setSidebarOpen(true);
    setActionState('loading');
    setSidebarContent(null);
    try {
      const imageUrl = await visualizeText(selectedText);
      if (imageUrl) {
        setSidebarContent({ type: 'image', data: imageUrl });
        setActionState('success');
      } else {
        setActionState('error');
      }
    } catch (error) {
      console.error(error);
      setActionState('error');
    }
  };

  const handleReadAloud = async () => {
    if (!selectedText) return;
    
    if (isPlaying && audioPlayerRef.current) {
      audioPlayerRef.current.stop();
      setIsPlaying(false);
      return;
    }

    try {
      setIsPlaying(true);
      const base64Audio = await readText(selectedText, voice);
      if (base64Audio) {
        const player = await playPCM(base64Audio);
        audioPlayerRef.current = player;
        player.source.onended = () => {
          setIsPlaying(false);
          audioPlayerRef.current = null;
        };
      } else {
        setIsPlaying(false);
      }
    } catch (error) {
      console.error(error);
      setIsPlaying(false);
    }
  };

  return (
    <div className="min-h-screen bg-zinc-950 text-zinc-200 font-sans flex flex-col">
      {/* Header */}
      <header className="border-b border-zinc-800 p-4 flex items-center justify-between bg-zinc-900/50 backdrop-blur-sm sticky top-0 z-10">
        <h1 className="text-xl font-semibold tracking-tight text-zinc-100">Text Reader & Visualizer</h1>
        <div className="flex items-center gap-4">
          <div className="flex items-center gap-2">
            <label className="text-sm text-zinc-400">Voice:</label>
            <select 
              value={voice} 
              onChange={(e) => setVoice(e.target.value)}
              className="bg-zinc-800 border border-zinc-700 rounded px-2 py-1 text-sm focus:outline-none focus:ring-2 focus:ring-zinc-600"
            >
              <option value="Kore">Kore</option>
              <option value="Puck">Puck</option>
              <option value="Charon">Charon</option>
              <option value="Fenrir">Fenrir</option>
              <option value="Zephyr">Zephyr</option>
            </select>
          </div>
          <label className="cursor-pointer bg-zinc-800 hover:bg-zinc-700 transition-colors px-4 py-2 rounded-lg flex items-center gap-2 text-sm font-medium">
            <Upload size={16} />
            Load .txt
            <input type="file" accept=".txt" onChange={handleFileUpload} className="hidden" />
          </label>
        </div>
      </header>

      {/* Main Content */}
      <main className="flex-1 flex relative overflow-hidden">
        <div 
          ref={textContainerRef}
          className="flex-1 overflow-y-auto p-8 md:p-12 lg:p-20"
        >
          {text ? (
            <div className="max-w-3xl mx-auto prose prose-invert prose-zinc lg:prose-lg">
              {text.split('\n').map((paragraph, idx) => (
                <p key={idx} className="mb-4 leading-relaxed text-zinc-300">{paragraph}</p>
              ))}
            </div>
          ) : (
            <div className="h-full flex flex-col items-center justify-center text-zinc-500">
              <BookOpen size={48} className="mb-4 opacity-50" />
              <p>Upload a text file to begin reading.</p>
            </div>
          )}
        </div>

        {/* Sidebar */}
        {sidebarOpen && (
          <div className="w-80 bg-zinc-900 border-l border-zinc-800 flex flex-col z-20 shadow-2xl animate-in slide-in-from-right-8 duration-300">
            <div className="p-4 border-b border-zinc-800 flex items-center justify-between bg-zinc-900/50 backdrop-blur-sm sticky top-0">
              <h2 className="font-medium text-zinc-100 flex items-center gap-2">
                {sidebarContent?.type === 'definition' ? <BookOpen size={16} className="text-zinc-400" /> : <ImageIcon size={16} className="text-zinc-400" />}
                {sidebarContent?.type === 'definition' ? 'Definition' : 'Visualization'}
              </h2>
              <button onClick={() => setSidebarOpen(false)} className="p-1.5 hover:bg-zinc-800 rounded-md text-zinc-400 hover:text-zinc-100 transition-colors">
                <X size={16} />
              </button>
            </div>
            <div className="p-6 flex-1 overflow-y-auto">
              {actionState === 'loading' && (
                <div className="flex flex-col items-center justify-center h-full text-zinc-500">
                  <Loader2 size={24} className="animate-spin mb-3 text-zinc-400" />
                  <p className="text-sm font-medium">Generating...</p>
                </div>
              )}
              {actionState === 'error' && (
                <div className="text-red-400 text-sm p-4 bg-red-950/30 rounded-lg border border-red-900/50 flex flex-col gap-2">
                  <span className="font-medium">Error</span>
                  An error occurred while processing your request. Please try again.
                </div>
              )}
              {actionState === 'success' && sidebarContent && (
                <div className="animate-in fade-in slide-in-from-bottom-4 duration-500">
                  {sidebarContent.type === 'definition' ? (
                    <div className="prose prose-invert prose-sm">
                      <p className="text-zinc-300 leading-relaxed text-base">{sidebarContent.data}</p>
                    </div>
                  ) : (
                    <div className="rounded-xl overflow-hidden border border-zinc-800 bg-zinc-950 shadow-lg">
                      <img src={sidebarContent.data} alt="Visualization" className="w-full h-auto object-cover" />
                    </div>
                  )}
                </div>
              )}
            </div>
          </div>
        )}
      </main>

      {/* Floating Toolbar */}
      {selectionRect && selectedText && (
        <div 
          className="fixed z-50 bg-zinc-800 border border-zinc-700 shadow-xl rounded-lg flex items-center p-1 gap-1 animate-in fade-in zoom-in-95 duration-200"
          style={{
            top: Math.max(10, selectionRect.top - 50) + 'px',
            left: Math.max(10, selectionRect.left + (selectionRect.width / 2) - 100) + 'px',
          }}
          onMouseDown={(e) => e.preventDefault()}
        >
          <button onClick={handleDefine} className="flex items-center gap-2 px-3 py-1.5 hover:bg-zinc-700 rounded text-sm font-medium text-zinc-200 transition-colors">
            <BookOpen size={14} />
            Define
          </button>
          <div className="w-px h-4 bg-zinc-700 mx-1" />
          <button onClick={handleVisualize} className="flex items-center gap-2 px-3 py-1.5 hover:bg-zinc-700 rounded text-sm font-medium text-zinc-200 transition-colors">
            <ImageIcon size={14} />
            Visualize
          </button>
          <div className="w-px h-4 bg-zinc-700 mx-1" />
          <button onClick={handleReadAloud} className={`flex items-center gap-2 px-3 py-1.5 hover:bg-zinc-700 rounded text-sm font-medium transition-colors ${isPlaying ? 'text-emerald-400' : 'text-zinc-200'}`}>
            <Volume2 size={14} />
            {isPlaying ? 'Stop' : 'Read'}
          </button>
        </div>
      )}
    </div>
  );
}
