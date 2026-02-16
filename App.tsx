import React, { useState, useEffect, useRef, useMemo } from 'react';
import ThreeBackground from './components/ThreeBackground';
import { HealthStatus, DetectionResult, Stats, DiseaseInfo, DiseaseRegion } from './types';
import { PIG_DISEASES, HEALTH_TIPS } from './constants';
import { analyzePigHealth, checkGeminiStatus } from './services/geminiService';
import { 
  Chart as ChartJS,
  ArcElement,
  Tooltip,
  Legend,
  CategoryScale,
  LinearScale
} from 'chart.js';

ChartJS.register(ArcElement, Tooltip, Legend, CategoryScale, LinearScale);

// --- MEDICAL GLOSSARY DATA ---

const MEDICAL_GLOSSARY: Record<string, { term: string; def: string; cat: string }> = {
  "asf": { term: "ASF", def: "African Swine Fever - A highly contagious and lethal viral disease. There is currently no vaccine.", cat: "Viral Disease" },
  "prrs": { term: "PRRS", def: "Porcine Reproductive and Respiratory Syndrome - Causes reproductive failure and severe respiratory issues.", cat: "Viral Disease" },
  "fmd": { term: "FMD", def: "Foot-and-Mouth Disease - Causes painful blisters on the snout, tongue, and feet, leading to lameness.", cat: "Viral Disease" },
  "csf": { term: "CSF", def: "Classical Swine Fever - Also known as hog cholera; results in high fever and skin hemorrhages.", cat: "Viral Disease" },
  "cyanosis": { term: "Cyanosis", def: "Bluish or purple discoloration of the skin caused by poor oxygenation or circulatory collapse.", cat: "Clinical Sign" },
  "cyanotic": { term: "Cyanotic", def: "Relating to cyanosis; often observed in ears (Blue Ear) or snout in viral infections.", cat: "Clinical Sign" },
  "lesion": { term: "Lesion", def: "Any abnormality in tissue caused by disease or trauma, such as sores, scabs, or ulcers.", cat: "Pathology" },
  "necrosis": { term: "Necrosis", def: "The localized death of living cells or tissues, typically appearing black or dark gray.", cat: "Pathology" },
  "necrotic": { term: "Necrotic", def: "Affected by necrosis; dead tissue that often serves as a site for secondary infection.", cat: "Pathology" },
  "pathogen": { term: "Pathogen", def: "A biological agent that causes disease, such as a virus, bacterium, or parasite.", cat: "Etiology" },
  "biosecurity": { term: "Biosecurity", def: "Procedures intended to protect humans or animals against disease or harmful biological agents.", cat: "Management" },
  "hemorrhage": { term: "Hemorrhage", def: "The release of blood from a broken vessel, either inside or outside the body.", cat: "Clinical Sign" },
  "mortality": { term: "Mortality", def: "The state of being subject to death; in farming, it refers to the rate of animal loss.", cat: "Epidemiology" },
  "mange": { term: "Mange", def: "A skin disease caused by parasitic mites, resulting in severe itching and crusting.", cat: "Parasitic" },
  "incubation": { term: "Incubation", def: "The time elapsed between exposure to a pathogen and when symptoms first appear.", cat: "Epidemiology" },
  "zoonotic": { term: "Zoonotic", def: "An infectious disease that is transmitted between species from animals to humans.", cat: "Epidemiology" },
  "pcr": { term: "PCR", def: "Polymerase Chain Reaction - A lab technique used to detect specific viral or bacterial DNA/RNA.", cat: "Diagnostics" },
  "vector": { term: "Vector", def: "An organism (like a louse or tick) that transmits a disease from one host to another.", cat: "Transmission" }
};

// --- UTILITIES ---

const extractFramesFromVideo = (file: File, intervalSeconds: number = 5): Promise<string[]> => {
  return new Promise((resolve, reject) => {
    const video = document.createElement('video');
    const canvas = document.createElement('canvas');
    const context = canvas.getContext('2d');
    const frames: string[] = [];
    
    video.src = URL.createObjectURL(file);
    video.muted = true;
    video.playsInline = true;

    video.onloadedmetadata = async () => {
      canvas.width = video.videoWidth;
      canvas.height = video.videoHeight;
      const duration = video.duration;
      
      for (let time = 0; time < duration; time += intervalSeconds) {
        video.currentTime = time;
        await new Promise((res) => {
          const onSeeked = () => {
            video.removeEventListener('seeked', onSeeked);
            context?.drawImage(video, 0, 0, canvas.width, canvas.height);
            frames.push(canvas.toDataURL('image/jpeg', 0.7));
            res(true);
          };
          video.addEventListener('seeked', onSeeked);
        });
      }
      
      URL.revokeObjectURL(video.src);
      resolve(frames);
    };

    video.onerror = (e) => reject(e);
  });
};

// --- PATHOGEN SEGMENTATION OVERLAY ---

const PathogenOverlay: React.FC<{ regions?: DiseaseRegion[] }> = ({ regions }) => {
  if (!regions || regions.length === 0) return null;

  return (
    <svg 
      viewBox="0 0 1000 1000" 
      className="absolute inset-0 w-full h-full pointer-events-none drop-shadow-2xl"
      preserveAspectRatio="none"
    >
      <defs>
        <filter id="lesion-glow">
          <feGaussianBlur stdDeviation="8" result="blur" />
          <feComposite in="SourceGraphic" in2="blur" operator="over" />
        </filter>
        <linearGradient id="pathogen-grad" x1="0%" y1="0%" x2="100%" y2="100%">
          <stop offset="0%" stopColor="rgba(244, 63, 94, 0.4)" />
          <stop offset="100%" stopColor="rgba(244, 63, 94, 0.1)" />
        </linearGradient>
      </defs>
      {regions.map((region, idx) => {
        // Handle pixel-level polygon data
        const points = region.polygon 
          ? region.polygon.map(([y, x]) => `${x},${y}`).join(' ')
          : null;
          
        const [ymin, xmin, ymax, xmax] = region.box_2d;

        return (
          <g key={idx} className="animate-in fade-in duration-700">
            {/* Detailed Mask */}
            {points ? (
              <polygon
                points={points}
                fill="url(#pathogen-grad)"
                stroke="rgb(244, 63, 94)"
                strokeWidth="2"
                filter="url(#lesion-glow)"
                className="transition-all duration-1000 animate-pulse"
                style={{ strokeDasharray: '10, 5' }}
              />
            ) : (
              // Fallback to Box if polygon is missing
              <rect
                x={xmin}
                y={ymin}
                width={xmax - xmin}
                height={ymax - ymin}
                fill="rgba(244, 63, 94, 0.1)"
                stroke="rgb(244, 63, 94)"
                strokeWidth="2"
                strokeDasharray="8 4"
              />
            )}
            
            {/* Clinical Label Hardware UI */}
            <g transform={`translate(${xmin}, ${ymin - 35 > 0 ? ymin - 35 : 10})`}>
              <rect
                width={Math.max(120, region.label.length * 10)}
                height="30"
                fill="rgba(15, 23, 42, 0.85)"
                className="backdrop-blur-md"
                stroke="rgb(244, 63, 94)"
                strokeWidth="1"
                rx="6"
              />
              <text
                x="8"
                y="20"
                fill="rgb(251, 113, 133)"
                fontSize="14"
                fontWeight="900"
                className="font-mono uppercase tracking-tighter"
              >
                {region.label}
              </text>
            </g>
          </g>
        );
      })}
    </svg>
  );
};

// --- UI COMPONENTS: SHARED ---

const SeverityIndicator: React.FC<{ level: number; showScore?: boolean; variant?: 'dots' | 'bar' }> = ({ level, showScore = true, variant = 'bar' }) => {
  const steps = [1, 2, 3, 4, 5];
  
  const getLevelColor = (l: number) => {
    if (l >= 5) return 'bg-red-500';
    if (l >= 4) return 'bg-orange-500';
    if (l >= 3) return 'bg-yellow-500';
    return 'bg-emerald-500';
  };

  const getLevelShadow = (l: number) => {
    if (l >= 5) return 'shadow-[0_0_12px_rgba(239,68,68,0.5)]';
    if (l >= 4) return 'shadow-[0_0_12px_rgba(249,115,22,0.5)]';
    if (l >= 3) return 'shadow-[0_0_12px_rgba(234,179,8,0.5)]';
    return 'shadow-[0_0_12px_rgba(16,185,129,0.5)]';
  };

  const getTextColor = () => {
    if (level >= 5) return 'text-red-400';
    if (level >= 4) return 'text-orange-400';
    if (level >= 3) return 'text-yellow-400';
    return 'text-emerald-400';
  };

  const getLabel = () => {
    if (level >= 5) return 'Critical';
    if (level >= 4) return 'High Risk';
    if (level >= 3) return 'Moderate';
    if (level >= 2) return 'Mild';
    return 'Low Risk';
  };

  if (variant === 'bar') {
    return (
      <div className="flex flex-col gap-2">
        <div className="flex items-center justify-between">
          <span className={`text-[10px] font-black uppercase tracking-[0.2em] ${getTextColor()}`}>{getLabel()}</span>
          {showScore && <span className="text-[10px] font-bold text-slate-500 tabular-nums">{level}/5</span>}
        </div>
        <div className="flex gap-1.5 h-2.5 w-40 overflow-hidden rounded-full bg-slate-800/50 p-0.5 border border-slate-700/30">
          {steps.map(s => (
            <div 
              key={s} 
              className={`flex-1 rounded-full transition-all duration-700 ${s <= level ? `${getLevelColor(level)} ${getLevelShadow(level)}` : 'bg-transparent opacity-20'}`} 
            />
          ))}
        </div>
      </div>
    );
  }

  return (
    <div className="flex items-center gap-4">
      <div className="flex gap-1.5">
        {steps.map(s => (
          <div 
            key={s} 
            className={`w-2.5 h-2.5 rounded-full border transition-all duration-500 ${s <= level ? `${getLevelColor(level)} ${getLevelShadow(level)} border-transparent scale-110` : 'bg-slate-900 border-slate-700 scale-90'}`} 
          />
        ))}
      </div>
      <div className="flex flex-col">
        <span className={`text-[9px] font-black uppercase tracking-widest ${getTextColor()}`}>{getLabel()}</span>
        {showScore && <span className="text-[8px] text-slate-600 font-bold tabular-nums">Level {level}</span>}
      </div>
    </div>
  );
};

const TermTooltip: React.FC<{ term: string; definition: string; category: string; children: React.ReactNode }> = ({ term, definition, category, children }) => (
  <span className="relative group/tooltip inline-block cursor-help border-b border-dotted border-slate-500 hover:border-pink-400 transition-colors">
    {children}
    <span className="absolute bottom-full left-1/2 -translate-x-1/2 mb-2 w-64 p-3 bg-slate-900 text-slate-200 text-[10px] rounded-xl shadow-2xl border border-slate-700 opacity-0 pointer-events-none group-hover/tooltip:opacity-100 transition-all duration-200 z-[60] leading-normal normal-case">
      <div className="flex flex-col gap-1">
        <div className="flex items-center justify-between border-b border-slate-800 pb-1 mb-1">
          <strong className="text-pink-400 font-bold">{term}</strong>
          <span className="text-[8px] bg-pink-500/10 text-pink-300 px-1.5 py-0.5 rounded border border-pink-500/20">{category}</span>
        </div>
        <p className="text-slate-400">{definition}</p>
      </div>
      <span className="absolute top-full left-1/2 -translate-x-1/2 border-8 border-transparent border-t-slate-900"></span>
    </span>
  </span>
);

const HighlightedAnalysis: React.FC<{ text: string }> = ({ text }) => {
  if (!text) return null;

  const categoryConfig = useMemo(() => {
    const data: Record<string, { type: 'status' | 'disease' | 'glossary', subType?: string, info?: any }> = {};
    
    const statusMap = {
      healthy: ["healthy", "normal", "well", "fit", "robust", "optimal", "stable", "thriving", "vigorous", "active", "สุขภาพดี", "ปกติ"],
      ill: ["ill", "unhealthy", "infected", "sick", "abnormal", "diseased", "positives", "symptomatic", "ailing", "unwell", "ป่วย", "ติดเชื้อ"],
      critical: ["critical", "high risk", "severe", "emergency", "dangerous", "urgent", "lethal", "fatal", "อันตราย", "วิกฤต"],
    };

    Object.entries(statusMap).forEach(([subType, keywords]) => {
      keywords.forEach(kw => {
        data[kw.toLowerCase()] = { type: 'status', subType };
      });
    });

    Object.entries(MEDICAL_GLOSSARY).forEach(([term, entry]) => {
      data[term.toLowerCase()] = { type: 'glossary', info: entry };
    });

    PIG_DISEASES.forEach(disease => {
      const mapping = { type: 'disease', info: disease } as const;
      data[disease.name.toLowerCase()] = mapping;
      disease.synonyms?.forEach(syn => {
        data[syn.toLowerCase()] = mapping;
      });
    });

    const sortedPatterns = Object.keys(data).sort((a, b) => b.length - a.length);
    const regex = new RegExp(`(${sortedPatterns.map(p => {
      const escaped = p.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
      return /^[a-z0-9\s-]+$/i.test(p) ? `\\b${escaped}\\b` : escaped;
    }).join('|')})`, 'gi');

    return { data, regex };
  }, []);

  const parts = text.split(categoryConfig.regex);

  return (
    <>
      {parts.map((part, i) => {
        if (!part) return null;
        const lowerPart = part.toLowerCase();
        const match = categoryConfig.data[lowerPart];

        if (!match) return part;

        if (match.type === 'glossary') {
          return (
            <TermTooltip key={i} term={match.info.term} definition={match.info.def} category={match.info.cat}>
              <span className="text-blue-400 font-semibold underline decoration-dotted decoration-blue-500/50 underline-offset-4">{part}</span>
            </TermTooltip>
          );
        }

        if (match.type === 'status') {
          const styles = {
            healthy: "text-emerald-400 font-bold",
            ill: "text-rose-400 font-bold",
            critical: "text-red-500 font-black uppercase tracking-tighter",
          };
          return <span key={i} className={styles[match.subType as keyof typeof styles]}>{part}</span>;
        }

        if (match.type === 'disease') {
          return (
            <span key={i} className="text-pink-400 font-bold border-b border-pink-500/30">
              {part}
            </span>
          );
        }

        return part;
      })}
    </>
  );
};

const ConfidenceGauge: React.FC<{ score: number }> = ({ score }) => {
  const radius = 16;
  const circumference = 2 * Math.PI * radius;
  const offset = circumference - (score * circumference);
  const color = score >= 0.8 ? 'text-emerald-500' : score >= 0.5 ? 'text-yellow-500' : 'text-red-500';

  return (
    <div className="relative flex items-center justify-center w-10 h-10">
      <svg className="w-full h-full -rotate-90">
        <circle cx="20" cy="20" r={radius} stroke="currentColor" strokeWidth="3" fill="transparent" className="text-slate-800" />
        <circle cx="20" cy="20" r={radius} stroke="currentColor" strokeWidth="3" fill="transparent" strokeDasharray={circumference} strokeDashoffset={offset} strokeLinecap="round" className={`${color} transition-all duration-1000`} />
      </svg>
      <span className={`absolute text-[8px] font-black ${color}`}>{Math.round(score * 100)}%</span>
    </div>
  );
};

// --- AUTHENTICATION MODULES ---

const GoogleAccountSelector: React.FC<{ onSelect: (email: string) => void; onClose: () => void }> = ({ onSelect, onClose }) => {
  const accounts = [
    { name: 'Dr. Sarah Smith', email: 's.smith.vet@gmail.com', img: 'https://i.pravatar.cc/150?u=sarah' },
    { name: 'Greenfield Admin', email: 'admin@greenfield-farms.io', img: 'https://i.pravatar.cc/150?u=farm' }
  ];

  return (
    <div className="fixed inset-0 z-[100] flex items-center justify-center p-4 bg-slate-950/80 backdrop-blur-sm animate-in fade-in duration-300">
      <div className="bg-white rounded-3xl w-full max-w-sm overflow-hidden shadow-2xl animate-in zoom-in-95 duration-300">
        <div className="p-6 text-center border-b border-slate-100">
          <svg viewBox="0 0 24 24" className="w-8 h-8 mx-auto mb-3"><path fill="#4285F4" d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z"/><path fill="#34A853" d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z"/><path fill="#FBBC05" d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l3.66-2.84z"/><path fill="#EA4335" d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 12-4.53z"/></svg>
          <h3 className="text-xl font-bold text-slate-900">Choose an account</h3>
          <p className="text-slate-500 text-sm">to continue to Smart Pig Care</p>
        </div>
        <div className="p-2">
          {accounts.map(acc => (
            <button key={acc.email} onClick={() => onSelect(acc.email)} className="w-full flex items-center gap-4 p-4 hover:bg-slate-50 transition-colors text-left group">
              <img src={acc.img} className="w-10 h-10 rounded-full border border-slate-100" alt="" />
              <div className="flex-1">
                <p className="text-sm font-bold text-slate-900">{acc.name}</p>
                <p className="text-xs text-slate-500">{acc.email}</p>
              </div>
            </button>
          ))}
          <button className="w-full flex items-center gap-4 p-4 hover:bg-slate-50 transition-colors text-left border-t border-slate-50">
            <div className="w-10 h-10 rounded-full bg-slate-100 flex items-center justify-center text-slate-400"><i className="fa-solid fa-user-plus"></i></div>
            <p className="text-sm font-bold text-slate-900">Use another account</p>
          </button>
        </div>
        <div className="p-4 bg-slate-50 text-[10px] text-slate-400 leading-relaxed text-center">
          <button onClick={onClose} className="text-slate-600 font-bold hover:underline mb-2">Cancel</button>
          <p>By continuing, Google will share your name, email, and profile picture with Smart Pig Care.</p>
        </div>
      </div>
    </div>
  );
};

const AuthContainer: React.FC<{ onAuth: (email: string) => void }> = ({ onAuth }) => {
  const [isRegister, setIsRegister] = useState(false);
  const [showGoogle, setShowGoogle] = useState(false);
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [isLoading, setIsLoading] = useState(false);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setIsLoading(true);
    setTimeout(() => {
      onAuth(email || 'demo.user@smartpig.ai');
      setIsLoading(false);
    }, 1200);
  };

  return (
    <div className="min-h-screen flex items-center justify-center p-6">
      {showGoogle && <GoogleAccountSelector onSelect={(e) => onAuth(e)} onClose={() => setShowGoogle(false)} />}
      
      <div className="w-full max-w-[420px] bg-slate-900/60 backdrop-blur-3xl border border-slate-800 rounded-[2.5rem] p-10 shadow-2xl relative overflow-hidden animate-in fade-in zoom-in-95 duration-500">
        <div className="absolute top-0 right-0 w-32 h-32 bg-pink-500/10 blur-3xl -translate-y-1/2 translate-x-1/2"></div>
        
        <div className="text-center mb-10">
          <div className="w-20 h-20 bg-pink-500/20 rounded-2xl flex items-center justify-center mx-auto mb-6 shadow-lg shadow-pink-500/10">
            <i className="fa-solid fa-piggy-bank text-4xl text-pink-400"></i>
          </div>
          <h1 className="text-3xl font-black font-['Kanit'] text-white tracking-tight">Smart Pig <span className="text-pink-400">Care</span></h1>
          <p className="text-slate-400 text-sm mt-2">{isRegister ? 'Join the clinical AI network' : 'Sign in to your diagnostic vault'}</p>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="space-y-1.5">
            <label className="text-[10px] font-black text-slate-500 uppercase tracking-widest pl-1">Email Terminal</label>
            <input 
              type="email" required value={email} onChange={(e) => setEmail(e.target.value)}
              placeholder="vet@agency.com"
              className="w-full bg-slate-950/40 border border-slate-800 rounded-2xl py-4 px-5 text-white placeholder:text-slate-700 focus:outline-none focus:ring-2 focus:ring-pink-500/20 transition-all font-medium"
            />
          </div>
          <div className="space-y-1.5">
            <label className="text-[10px] font-black text-slate-500 uppercase tracking-widest pl-1">Secure Pass-Key</label>
            <input 
              type="password" required value={password} onChange={(e) => setPassword(e.target.value)}
              placeholder="••••••••"
              className="w-full bg-slate-950/40 border border-slate-800 rounded-2xl py-4 px-5 text-white placeholder:text-slate-700 focus:outline-none focus:ring-2 focus:ring-pink-500/20 transition-all font-medium"
            />
          </div>
          <button type="submit" disabled={isLoading} className="w-full bg-pink-600 hover:bg-pink-500 text-white font-bold py-4 rounded-2xl transition-all shadow-lg active:scale-[0.98] disabled:opacity-50 flex items-center justify-center gap-3">
            {isLoading ? <i className="fa-solid fa-circle-notch animate-spin"></i> : <span>{isRegister ? 'Create Credentials' : 'Start Session'}</span>}
          </button>
        </form>

        <div className="relative my-8">
          <div className="absolute inset-0 flex items-center"><div className="w-full border-t border-slate-800"></div></div>
          <div className="relative flex justify-center text-[9px] uppercase tracking-widest font-black text-slate-600"><span className="bg-[#0f172a]/0 px-3">or continue with</span></div>
        </div>

        <button onClick={() => setShowGoogle(true)} className="w-full bg-white hover:bg-slate-100 text-slate-900 font-bold py-4 rounded-2xl transition-all flex items-center justify-center gap-4 active:scale-[0.98] shadow-md">
          <svg viewBox="0 0 24 24" className="w-5 h-5"><path fill="#EA4335" d="M5.2662 9.7645c-.2544.7578-.3959 1.5714-.3959 2.4178s.1415 1.66.3959 2.4178L1.9712 17.15c-.8386-1.6373-1.3144-3.483-1.3144-5.4322 0-1.9492.4758-3.7949 1.3144-5.4322l3.295 2.4789z"/><path fill="#FBBC05" d="M16.0409 18.0174c-1.1474.751-2.5393 1.2126-4.1192 1.2126-3.1039 0-5.7745-1.954-6.8405-4.6477l-3.295 2.4789c1.657 4.1534 5.6792 7.086 10.1355 7.086 2.8251 0 5.4124-1.1818 7.2348-3.085l-3.1156-3.0448z"/><path fill="#4285F4" d="M19.8051 12.2177c0-.629-.0505-1.258-.1515-1.887H11.9218v3.5702h4.4176c-.1901 1.0267-.7754 1.8953-1.6425 2.4746l3.1156 3.0448c1.8224-1.6845 2.8944-4.1654 2.8944-7.2026z"/><path fill="#34A853" d="M11.9218 4.77c1.6425 0 3.1156.5658 4.2762 1.6663l3.2045-3.2045C17.4589 1.4116 14.8715 0 11.9218 0 7.4655 0 3.4433 2.9326 1.7863 7.086l3.295 2.4789C6.1473 6.724 8.8179 4.77 11.9218 4.77z"/></svg>
          Google Enterprise
        </button>

        <p className="text-center mt-8 text-slate-500 text-xs">
          {isRegister ? 'Already have an account?' : 'New specialist?'} <button onClick={() => setIsRegister(!isRegister)} className="text-pink-400 font-bold hover:underline">{isRegister ? 'Log In' : 'Register'}</button>
        </p>
      </div>
    </div>
  );
};

// --- MODALS ---

const DiseaseModal: React.FC<{ disease: DiseaseInfo; onClose: () => void }> = ({ disease, onClose }) => (
  <div className="fixed inset-0 z-[100] flex items-center justify-center p-4 md:p-10 bg-slate-950/90 backdrop-blur-md animate-in fade-in duration-300">
    <div className="absolute inset-0" onClick={onClose}></div>
    <div className="bg-slate-900 border border-slate-800 w-full max-w-4xl rounded-[3rem] overflow-hidden shadow-2xl relative z-10 flex flex-col max-h-[90vh] animate-in zoom-in-95 duration-300">
      <button onClick={onClose} className="absolute top-6 right-6 w-10 h-10 bg-slate-800 hover:bg-slate-700 text-white rounded-full flex items-center justify-center transition-colors z-20">
        <i className="fa-solid fa-xmark"></i>
      </button>

      <div className="p-10 overflow-y-auto custom-scrollbar">
        <div className="flex flex-col md:flex-row gap-8 mb-10 items-start md:items-center">
          <div className="w-20 h-20 bg-pink-500/20 rounded-3xl flex items-center justify-center text-4xl text-pink-400 shadow-xl shadow-pink-500/10 shrink-0">
            <i className={`fa-solid ${disease.icon || 'fa-disease'}`}></i>
          </div>
          <div className="flex-1">
            <div className="flex items-center gap-3 mb-2">
              <span className="text-[10px] font-black uppercase tracking-widest text-pink-500 bg-pink-500/10 px-3 py-1 rounded-full border border-pink-500/20">{disease.isSkinDisease ? 'Skin Condition' : 'Systemic Disease'}</span>
              <span className="text-xs text-slate-500 italic font-medium">({disease.scientificName})</span>
            </div>
            <h2 className="text-4xl font-black font-['Kanit'] text-white leading-none">{disease.name}</h2>
          </div>
          <div className="shrink-0 pt-2 md:pt-0">
            <SeverityIndicator level={disease.severity} variant="bar" />
          </div>
        </div>

        <p className="text-lg text-slate-300 leading-relaxed font-light italic border-l-4 border-pink-500/30 pl-6 mb-12">{disease.description}</p>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
          <section className="bg-slate-800/30 p-8 rounded-[2rem] border border-slate-800">
            <h3 className="text-blue-400 font-black font-['Kanit'] uppercase tracking-widest text-sm mb-6 flex items-center gap-3"><i className="fa-solid fa-stethoscope"></i> Clinical Signs</h3>
            <ul className="space-y-4">
              {disease.symptoms?.map(s => (
                <li key={s} className="text-slate-300 flex items-start gap-4 text-sm bg-slate-900/40 p-3 rounded-xl border border-slate-800/50">
                  <div className="w-2 h-2 bg-blue-500 rounded-full mt-1.5 shrink-0 shadow-[0_0_8px_rgba(59,130,246,0.6)]"></div>
                  {s}
                </li>
              ))}
            </ul>
          </section>

          <section className="bg-slate-800/30 p-8 rounded-[2rem] border border-slate-800">
            <h3 className="text-emerald-400 font-black font-['Kanit'] uppercase tracking-widest text-sm mb-6 flex items-center gap-3"><i className="fa-solid fa-shield-virus"></i> Prevention Protocol</h3>
            <ul className="space-y-4">
              {disease.prevention?.map(p => (
                <li key={p} className="text-slate-300 flex items-start gap-4 text-sm bg-slate-900/40 p-3 rounded-xl border border-slate-800/50">
                  <div className="w-2 h-2 bg-emerald-500 rounded-full mt-1.5 shrink-0 shadow-[0_0_8px_rgba(16,185,129,0.6)]"></div>
                  {p}
                </li>
              ))}
            </ul>
          </section>

          {disease.treatment && (
            <section className="col-span-1 md:col-span-2 bg-slate-800/30 p-8 rounded-[2rem] border border-slate-800">
              <h3 className="text-orange-400 font-black font-['Kanit'] uppercase tracking-widest text-sm mb-6 flex items-center gap-3"><i className="fa-solid fa-kit-medical"></i> Management & Treatment</h3>
              <ul className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                {disease.treatment.map(t => (
                  <li key={t} className="text-slate-300 flex items-center gap-4 text-sm bg-slate-900/40 p-4 rounded-2xl border border-slate-800/50">
                    <i className="fa-solid fa-check text-orange-400"></i>
                    {t}
                  </li>
                ))}
              </ul>
            </section>
          )}
        </div>
      </div>

      <div className="bg-slate-950/40 p-8 border-t border-slate-800 flex justify-between items-center">
        <p className="text-[10px] font-bold text-slate-500 uppercase tracking-widest">Pig Health Resource Center</p>
        <button onClick={onClose} className="bg-slate-800 hover:bg-slate-700 text-white font-bold px-8 py-3 rounded-2xl transition-all">Confirm & Exit</button>
      </div>
    </div>
  </div>
);

// --- MAIN DASHBOARD COMPONENTS ---

const HealthTipSection: React.FC<{ language: 'en' | 'th' }> = ({ language }) => {
  const [tipIdx, setTipIdx] = useState(0);
  useEffect(() => {
    const itv = setInterval(() => setTipIdx(p => (p + 1) % HEALTH_TIPS.length), 6000);
    return () => clearInterval(itv);
  }, []);
  const tip = HEALTH_TIPS[tipIdx];
  return (
    <div className="bg-gradient-to-r from-blue-600/10 to-pink-600/10 border border-white/5 p-6 rounded-3xl flex items-center gap-6 animate-in slide-in-from-top-4 duration-700">
      <div className="w-14 h-14 bg-white/5 rounded-2xl flex items-center justify-center text-2xl text-blue-400 shrink-0"><i className={`fa-solid ${tip.icon}`}></i></div>
      <div className="flex-1">
        <h4 className="font-bold text-white mb-1 font-['Kanit']">{tip.title[language]}</h4>
        <p className="text-sm text-slate-400 leading-relaxed italic">"{tip.text[language]}"</p>
      </div>
    </div>
  );
};

const DiagnosticResultCard: React.FC<{ res: DetectionResult; onDiseaseClick: (n: string) => void; onToggleImportant: (id: string) => void }> = ({ res, onDiseaseClick, onToggleImportant }) => {
  const isHealthy = res.status === HealthStatus.HEALTHY || res.isVerifiedHealthy;
  const [showSegmentation, setShowSegmentation] = useState(true);

  return (
    <div className={`bg-slate-900/60 border rounded-3xl overflow-hidden group hover:border-slate-700 transition-all flex flex-col ${res.isImportant ? 'border-yellow-500/30 shadow-[0_0_15px_rgba(234,179,8,0.1)]' : 'border-slate-800'}`}>
      <div className="aspect-video relative overflow-hidden bg-slate-950">
        <img src={res.imageUrl} className="w-full h-full object-cover transition-transform duration-500 group-hover:scale-105" alt="" />
        
        {/* Spatial Overlay */}
        {showSegmentation && <PathogenOverlay regions={res.detectedRegions} />}

        <div className="absolute top-3 left-3 flex gap-2">
          <span className={`px-2 py-0.5 rounded-lg text-[9px] font-black uppercase tracking-widest backdrop-blur-md border ${isHealthy ? 'bg-emerald-500/20 text-emerald-400 border-emerald-500/30' : 'bg-rose-500/20 text-rose-400 border-rose-500/30'}`}>
            {res.status}
          </span>
          {res.fileName?.toLowerCase().match(/\.(mp4|webm|mov)$/) && (
            <span className="px-2 py-0.5 rounded-lg text-[9px] font-black uppercase tracking-widest backdrop-blur-md border bg-blue-500/20 text-blue-400 border-blue-500/30">
              <i className="fa-solid fa-video mr-1 text-[8px]"></i> Video
            </span>
          )}
        </div>
        
        {res.detectedRegions && res.detectedRegions.length > 0 && (
          <button 
            onClick={() => setShowSegmentation(!showSegmentation)}
            className={`absolute bottom-3 right-3 px-3 py-1.5 rounded-xl text-[10px] font-black uppercase tracking-widest backdrop-blur-xl border transition-all ${showSegmentation ? 'bg-pink-600/40 border-pink-500 text-white shadow-[0_0_15px_rgba(219,39,119,0.3)]' : 'bg-slate-900/60 border-slate-700 text-slate-400'}`}
          >
            <i className={`fa-solid ${showSegmentation ? 'fa-eye' : 'fa-eye-slash'} mr-2`}></i>
            Neural View
          </button>
        )}

        <button onClick={() => onToggleImportant(res.id)} className={`absolute top-3 right-3 w-8 h-8 rounded-full flex items-center justify-center backdrop-blur-md transition-all ${res.isImportant ? 'bg-yellow-500 text-slate-900' : 'bg-slate-900/40 text-white hover:text-yellow-400'}`}>
          <i className="fa-solid fa-star"></i>
        </button>
      </div>
      <div className="p-5 flex-1 flex flex-col">
        <div className="flex justify-between items-start mb-4">
          <p className="text-[9px] font-bold text-slate-500">{new Date(res.timestamp).toLocaleString()}</p>
          <ConfidenceGauge score={res.confidence} />
        </div>
        <div className="text-xs text-slate-400 leading-relaxed mb-4 line-clamp-3 italic">
          <HighlightedAnalysis text={res.aiAnalysis || ''} />
        </div>
        <div className="mt-auto flex flex-wrap gap-1.5">
          {res.detectedDiseases.map(d => (
            <button key={d} onClick={() => onDiseaseClick(d)} className="text-[9px] font-bold bg-slate-800 hover:bg-slate-750 text-slate-300 px-2 py-0.5 rounded-md border border-slate-700 transition-colors">{d}</button>
          ))}
        </div>
      </div>
    </div>
  );
};

const DiseaseCard: React.FC<{ disease: DiseaseInfo; onSelect: (d: DiseaseInfo) => void }> = ({ disease, onSelect }) => (
  <div className="bg-slate-900/40 border border-slate-800 p-8 rounded-[2rem] hover:bg-slate-900/60 transition-all group">
    <div className="flex flex-col md:flex-row justify-between gap-6 mb-6">
      <div className="flex items-center gap-5">
        <div className="w-14 h-14 bg-pink-500/10 rounded-2xl flex items-center justify-center text-2xl text-pink-400 shadow-lg shadow-pink-500/5 group-hover:scale-110 transition-transform">
          <i className={`fa-solid ${disease.icon || 'fa-disease'}`}></i>
        </div>
        <div>
          <div className="flex items-center gap-2 mb-1">
            <span className="text-[9px] font-black uppercase tracking-widest text-pink-500 bg-pink-500/10 px-2 py-0.5 rounded-md border border-pink-500/20">{disease.isSkinDisease ? 'Skin' : 'Systemic'}</span>
            <span className="text-[9px] text-slate-600 font-bold italic">{disease.scientificName}</span>
          </div>
          <h3 className="text-2xl font-bold font-['Kanit'] text-white">{disease.name}</h3>
        </div>
      </div>
      <SeverityIndicator level={disease.severity} variant="bar" />
    </div>
    <p className="text-slate-400 leading-relaxed text-sm mb-6 max-w-2xl">{disease.description}</p>
    <div className="flex items-center justify-between mt-auto pt-4 border-t border-slate-800/50">
      <div className="flex gap-2">
        {disease.symptoms?.slice(0, 3).map(s => (
          <span key={s} className="text-[8px] bg-slate-800 text-slate-400 px-2 py-1 rounded-lg uppercase tracking-tighter border border-slate-700/50">{s}</span>
        ))}
        {(disease.symptoms?.length || 0) > 3 && <span className="text-[8px] text-slate-600 font-bold">+{(disease.symptoms?.length || 0) - 3}</span>}
      </div>
      <button onClick={() => onSelect(disease)} className="text-[10px] font-black uppercase tracking-widest text-pink-400 hover:text-pink-300 transition-colors flex items-center gap-2">
        Clinical View <i className="fa-solid fa-arrow-right"></i>
      </button>
    </div>
  </div>
);

// --- MAIN APPLICATION ENTRY ---

const App: React.FC = () => {
  const [isLoggedIn, setIsLoggedIn] = useState(() => localStorage.getItem('pig-auth') === 'true');
  const [userEmail, setUserEmail] = useState(() => localStorage.getItem('pig-user') || '');
  const [activeTab, setActiveTab] = useState('dashboard');
  const [language, setLanguage] = useState<'en' | 'th'>('en');
  const [results, setResults] = useState<DetectionResult[]>(() => {
    const saved = localStorage.getItem('pig-results');
    return saved ? JSON.parse(saved) : [];
  });
  const [isScanning, setIsScanning] = useState(false);
  const [scanProgress, setScanProgress] = useState('');
  const [selectedDisease, setSelectedDisease] = useState<DiseaseInfo | null>(null);
  
  // Real-time API Connection status
  const [apiStatus, setApiStatus] = useState<'Connected' | 'Connecting...' | 'Error' | 'Idle'>('Idle');

  const videoRef = useRef<HTMLVideoElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    localStorage.setItem('pig-results', JSON.stringify(results));
  }, [results]);

  // Trigger API check when entering settings tab
  useEffect(() => {
    if (activeTab === 'settings') {
      const runCheck = async () => {
        setApiStatus('Connecting...');
        const isOk = await checkGeminiStatus();
        setApiStatus(isOk ? 'Connected' : 'Error');
      };
      runCheck();
    }
  }, [activeTab]);

  const handleAuth = (email: string) => {
    setIsLoggedIn(true);
    setUserEmail(email);
    localStorage.setItem('pig-auth', 'true');
    localStorage.setItem('pig-user', email);
  };

  const handleLogout = () => {
    if (window.confirm('Terminate clinical session?')) {
      setIsLoggedIn(false);
      localStorage.removeItem('pig-auth');
      localStorage.removeItem('pig-user');
    }
  };

  const handleDiseaseClick = (name: string) => {
    const d = PIG_DISEASES.find(disease => 
      disease.name.toLowerCase().includes(name.toLowerCase()) || 
      disease.synonyms?.some(s => s.toLowerCase() === name.toLowerCase())
    );
    if (d) setSelectedDisease(d);
  };

  const toggleImportant = (id: string) => {
    setResults(prev => prev.map(r => r.id === id ? { ...r, isImportant: !r.isImportant } : r));
  };

  const startWebcam = async () => {
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ video: true });
      if (videoRef.current) {
        videoRef.current.srcObject = stream;
      }
    } catch (err) {
      alert("Camera access denied. Please check permissions.");
    }
  };

  const captureAndAnalyze = async () => {
    if (!videoRef.current || !canvasRef.current) return;
    setIsScanning(true);
    setScanProgress('Precise Neural Segmentation...');
    try {
      const ctx = canvasRef.current.getContext('2d');
      if (!ctx) return;
      canvasRef.current.width = videoRef.current.videoWidth;
      canvasRef.current.height = videoRef.current.videoHeight;
      ctx.drawImage(videoRef.current, 0, 0);
      const base64 = canvasRef.current.toDataURL('image/jpeg');
      const analysis = await analyzePigHealth(base64, language);
      const newRes: DetectionResult = {
        id: Math.random().toString(36).substr(2, 9),
        timestamp: Date.now(),
        status: (analysis.status as HealthStatus) || HealthStatus.UNKNOWN,
        detectedDiseases: analysis.detectedDiseases || [],
        detectedRegions: analysis.detectedRegions || [],
        confidence: analysis.confidence || 0,
        imageUrl: base64,
        aiAnalysis: analysis.aiAnalysis,
        isImportant: false
      };
      setResults(prev => [newRes, ...prev]);
    } catch (err) {
      console.error(err);
    } finally {
      setIsScanning(false);
      setScanProgress('');
    }
  };

  const handleFileUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = e.target.files;
    if (!files) return;

    setIsScanning(true);
    
    try {
      for (let i = 0; i < files.length; i++) {
        const file = files[i];
        setScanProgress(`Processing: ${file.name}`);
        
        let frames: string[] = [];
        if (file.type.startsWith('video/')) {
          setScanProgress(`Extracting frames from video: ${file.name}...`);
          frames = await extractFramesFromVideo(file, 5);
        } else {
          const reader = new FileReader();
          const base64 = await new Promise<string>((resolve) => {
            reader.onload = (e) => resolve(e.target?.result as string);
            reader.readAsDataURL(file);
          });
          frames = [base64];
        }

        setScanProgress(`AI analyzing clinical indicators for: ${file.name}...`);
        const analysis = await analyzePigHealth(frames, language);
        
        const newRes: DetectionResult = {
          id: Math.random().toString(36).substr(2, 9),
          timestamp: Date.now(),
          status: (analysis.status as HealthStatus) || HealthStatus.UNKNOWN,
          detectedDiseases: analysis.detectedDiseases || [],
          detectedRegions: analysis.detectedRegions || [],
          confidence: analysis.confidence || 0,
          imageUrl: frames[0],
          fileName: file.name,
          aiAnalysis: analysis.aiAnalysis,
          isImportant: false
        };
        
        setResults(prev => [newRes, ...prev]);
      }
    } catch (error) {
      console.error(error);
      alert("Error processing file. Check format and size.");
    } finally {
      setIsScanning(false);
      setScanProgress('');
      if (fileInputRef.current) fileInputRef.current.value = '';
    }
  };

  const stats = results.reduce((acc, r) => {
    acc.total++;
    if (r.status === HealthStatus.HEALTHY) acc.healthy++;
    return acc;
  }, { total: 0, healthy: 0 });

  if (!isLoggedIn) {
    return (
      <div className="min-h-screen relative overflow-hidden bg-[#0f172a]">
        <ThreeBackground />
        <AuthContainer onAuth={handleAuth} />
      </div>
    );
  }

  return (
    <div className="min-h-screen flex flex-col md:flex-row relative overflow-hidden bg-[#0f172a]">
      <ThreeBackground />
      
      {selectedDisease && <DiseaseModal disease={selectedDisease} onClose={() => setSelectedDisease(null)} />}

      {/* Sidebar */}
      <aside className="w-full md:w-72 bg-slate-900/80 backdrop-blur-xl border-r border-slate-800 flex flex-col p-6 z-20">
        <div className="flex items-center gap-4 mb-10">
          <div className="bg-pink-500/20 p-3 rounded-2xl shadow-lg shadow-pink-500/10">
            <i className="fa-solid fa-piggy-bank text-3xl text-pink-400"></i>
          </div>
          <div>
            <h1 className="text-xl font-bold font-['Kanit'] text-white">Smart Pig Care</h1>
            <p className="text-[9px] text-blue-400 tracking-widest uppercase font-black">Clinical Engine v3.1</p>
          </div>
        </div>

        <div className="mb-8 p-4 bg-slate-800/40 rounded-2xl border border-slate-700/50 flex items-center gap-3">
          <div className="w-10 h-10 rounded-full bg-slate-700 flex items-center justify-center text-slate-400"><i className="fa-solid fa-user-doctor"></i></div>
          <div className="flex-1 min-w-0">
            <p className="text-[8px] text-slate-500 uppercase font-black mb-1">Active Vet</p>
            <p className="text-xs text-slate-200 font-bold truncate">{userEmail}</p>
          </div>
        </div>

        <nav className="flex-1 space-y-1">
          {[
            { id: 'dashboard', icon: 'fa-chart-line', label: 'Dashboard' },
            { id: 'important', icon: 'fa-star', label: 'Important' },
            { id: 'scan', icon: 'fa-camera', label: 'Live Scanner' },
            { id: 'upload', icon: 'fa-cloud-arrow-up', label: 'Upload Analysis' },
            { id: 'database', icon: 'fa-book-medical', label: 'Disease DB' },
            { id: 'settings', icon: 'fa-sliders', label: 'Settings' }
          ].map(item => (
            <button key={item.id} onClick={() => setActiveTab(item.id)} className={`w-full flex items-center gap-3 p-4 rounded-2xl transition-all ${activeTab === item.id ? 'bg-pink-500/10 text-white border-l-4 border-pink-500' : 'text-slate-400 hover:bg-slate-800'}`}>
              <i className={`fa-solid ${item.icon} w-5`}></i>
              <span className="font-['Kanit'] font-medium">{item.label}</span>
            </button>
          ))}
        </nav>

        <button onClick={handleLogout} className="mt-10 w-full flex items-center gap-3 p-4 rounded-2xl text-slate-500 hover:bg-rose-500/10 hover:text-rose-400 transition-all">
          <i className="fa-solid fa-right-from-bracket"></i>
          <span className="font-['Kanit']">Log Out</span>
        </button>
      </aside>

      {/* Main Content */}
      <main className="flex-1 p-6 md:p-10 overflow-y-auto max-h-screen z-10 custom-scrollbar">
        {activeTab === 'dashboard' && (
          <div className="space-y-8 animate-in fade-in duration-500">
            <header>
              <h2 className="text-3xl font-bold font-['Kanit'] text-white mb-2">Aggregate Metrics</h2>
              <p className="text-slate-400">Automated diagnostic throughput from all farm cameras</p>
            </header>
            <HealthTipSection language={language} />
            <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
              <div className="bg-slate-900/60 p-6 rounded-3xl border border-slate-800">
                <p className="text-slate-500 text-[10px] font-black uppercase tracking-widest mb-2">Total Scans</p>
                <p className="text-4xl font-black text-white tabular-nums">{stats.total}</p>
              </div>
              <div className="bg-slate-900/60 p-6 rounded-3xl border border-slate-800">
                <p className="text-slate-500 text-[10px] font-black uppercase tracking-widest mb-2">Healthy Rate</p>
                <p className="text-4xl font-black text-emerald-400 tabular-nums">{stats.total ? Math.round((stats.healthy / stats.total) * 100) : 0}%</p>
              </div>
              <div className="bg-slate-900/60 p-6 rounded-3xl border border-slate-800">
                <p className="text-slate-500 text-[10px] font-black uppercase tracking-widest mb-2">Alert Frequency</p>
                <p className="text-4xl font-black text-rose-500 tabular-nums">{stats.total - stats.healthy}</p>
              </div>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
              {results.map(r => <DiagnosticResultCard key={r.id} res={r} onDiseaseClick={handleDiseaseClick} onToggleImportant={toggleImportant} />)}
            </div>
          </div>
        )}

        {activeTab === 'important' && (
          <div className="space-y-8 animate-in slide-in-from-bottom-4 duration-500">
            <header>
              <h2 className="text-3xl font-bold font-['Kanit'] text-white mb-2">Marked Alerts</h2>
              <p className="text-slate-400">High-priority clinical observations</p>
            </header>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
              {results.filter(r => r.isImportant).map(r => <DiagnosticResultCard key={r.id} res={r} onDiseaseClick={handleDiseaseClick} onToggleImportant={toggleImportant} />)}
              {results.filter(r => r.isImportant).length === 0 && (
                <div className="col-span-full py-20 text-center text-slate-500 bg-slate-900/20 border border-dashed border-slate-800 rounded-[2rem]">
                  <i className="fa-solid fa-star text-4xl mb-4 opacity-20"></i>
                  <p className="font-['Kanit']">No high-priority alerts found.</p>
                </div>
              )}
            </div>
          </div>
        )}

        {activeTab === 'upload' && (
          <div className="max-w-3xl mx-auto space-y-8 animate-in slide-in-from-top-4 duration-500">
            <header className="text-center">
              <h2 className="text-3xl font-black font-['Kanit'] text-white">Upload Analysis</h2>
              <p className="text-slate-400">Process pig farm media files (Images or Videos)</p>
            </header>
            
            <div 
              onClick={() => fileInputRef.current?.click()}
              className="bg-slate-900/40 border-2 border-dashed border-slate-800 p-16 rounded-[2.5rem] text-center hover:border-pink-500/50 transition-all group cursor-pointer"
            >
              <div className="w-20 h-20 bg-slate-800 rounded-3xl flex items-center justify-center mx-auto mb-6 text-slate-600 group-hover:text-pink-400 transition-colors">
                <i className="fa-solid fa-cloud-arrow-up text-4xl"></i>
              </div>
              <h3 className="text-xl font-bold text-white mb-2">Drop Clinical Media Here</h3>
              <p className="text-slate-500 text-sm max-w-sm mx-auto">Upload JPG, PNG images or MP4, WebM videos. We'll automatically extract frames for AI analysis.</p>
              <input 
                ref={fileInputRef} 
                type="file" 
                multiple 
                accept="image/*,video/*" 
                className="hidden" 
                onChange={handleFileUpload} 
              />
            </div>

            {isScanning && (
              <div className="p-8 bg-slate-900/80 backdrop-blur-md rounded-3xl border border-pink-500/30 flex flex-col items-center gap-4 animate-in fade-in zoom-in-95">
                <div className="w-12 h-12 border-4 border-t-pink-500 border-r-transparent border-b-pink-500 border-l-transparent rounded-full animate-spin"></div>
                <div className="text-center">
                  <p className="text-white font-bold mb-1">Neural Segmentation in Progress</p>
                  <p className="text-xs text-slate-500 font-mono">{scanProgress}</p>
                </div>
              </div>
            )}
          </div>
        )}

        {activeTab === 'scan' && (
          <div className="max-w-3xl mx-auto space-y-8 animate-in zoom-in-95 duration-500">
            <header className="text-center">
              <h2 className="text-3xl font-black font-['Kanit'] text-white">Live AI Scanner</h2>
              <p className="text-slate-400">Computer vision diagnostic terminal</p>
            </header>
            <div className={`bg-black aspect-video rounded-[2.5rem] overflow-hidden relative group border-2 ${isScanning ? 'border-pink-500 shadow-[0_0_30px_rgba(236,72,153,0.3)]' : 'border-slate-800'}`}>
              <video ref={videoRef} autoPlay playsInline className="w-full h-full object-cover" />
              <canvas ref={canvasRef} className="hidden" />
              {!videoRef.current?.srcObject && (
                <div className="absolute inset-0 flex items-center justify-center bg-black/60">
                  <button onClick={startWebcam} className="bg-white text-slate-950 font-bold px-8 py-3 rounded-2xl shadow-xl hover:scale-105 transition-transform">Start Hardware Link</button>
                </div>
              )}
              {videoRef.current?.srcObject && (
                <div className="absolute bottom-8 left-1/2 -translate-x-1/2 flex gap-4">
                  <button onClick={captureAndAnalyze} disabled={isScanning} className="bg-pink-600 hover:bg-pink-500 text-white font-bold px-10 py-4 rounded-2xl shadow-xl shadow-pink-600/20 active:scale-95 transition-all flex items-center gap-3">
                    {isScanning ? <><i className="fa-solid fa-circle-notch animate-spin"></i> Mapping...</> : <><i className="fa-solid fa-bolt"></i> Run Diagnostic</>}
                  </button>
                </div>
              )}
            </div>
          </div>
        )}

        {activeTab === 'database' && (
          <div className="space-y-8 animate-in fade-in duration-500">
            <header>
              <h2 className="text-3xl font-bold font-['Kanit'] text-white mb-2">Disease Library</h2>
              <p className="text-slate-400">Clinical reference for swine pathology and biosecurity protocols</p>
            </header>
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
              {PIG_DISEASES.map(d => <DiseaseCard key={d.name} disease={d} onSelect={setSelectedDisease} />)}
            </div>
          </div>
        )}

        {activeTab === 'settings' && (
          <div className="max-w-2xl mx-auto space-y-12 animate-in slide-in-from-bottom-4 duration-500">
            <header className="text-center">
              <h2 className="text-3xl font-black font-['Kanit'] text-white">System Configuration</h2>
              <p className="text-slate-400">Manage diagnostic engine and preferences</p>
            </header>
            
            <section className="bg-slate-900/60 p-8 rounded-[2rem] border border-slate-800 space-y-10">
              {/* New AI Model Information Section */}
              <div className="space-y-6">
                <div className="flex items-center gap-3">
                  <div className="w-8 h-8 rounded-lg bg-pink-500/10 flex items-center justify-center text-pink-400">
                    <i className="fa-solid fa-brain"></i>
                  </div>
                  <h4 className="text-white font-bold text-lg">AI Model Information</h4>
                </div>
                
                <div className="bg-slate-950/40 p-5 rounded-2xl border border-slate-800 flex items-center justify-between">
                  <div className="space-y-1">
                    <p className="text-xs font-black text-slate-500 uppercase tracking-widest">Active Engine</p>
                    <p className="text-sm font-bold text-slate-200">Gemini 3 Pro (Spatial Edition)</p>
                  </div>
                  
                  <div className="flex items-center gap-3 px-4 py-2 bg-slate-900 rounded-xl border border-slate-800">
                    <div className={`w-2.5 h-2.5 rounded-full ${
                      apiStatus === 'Connected' ? 'bg-emerald-500 shadow-[0_0_10px_rgba(16,185,129,0.5)]' :
                      apiStatus === 'Connecting...' ? 'bg-yellow-500 animate-pulse' :
                      apiStatus === 'Error' ? 'bg-rose-500 shadow-[0_0_10px_rgba(244,63,94,0.5)]' :
                      'bg-slate-700'
                    }`}></div>
                    <span className={`text-[11px] font-black uppercase tracking-widest ${
                      apiStatus === 'Connected' ? 'text-emerald-400' :
                      apiStatus === 'Connecting...' ? 'text-yellow-400' :
                      apiStatus === 'Error' ? 'text-rose-400' :
                      'text-slate-500'
                    }`}>
                      {apiStatus}
                    </span>
                  </div>
                </div>
              </div>

              <div className="pt-8 border-t border-slate-800 flex items-center justify-between">
                <div>
                  <h4 className="text-white font-bold mb-1">Display Language</h4>
                  <p className="text-xs text-slate-500">Language for AI analysis and UI</p>
                </div>
                <div className="flex bg-slate-950 p-1 rounded-xl border border-slate-800">
                  <button onClick={() => setLanguage('en')} className={`px-4 py-2 rounded-lg text-xs font-bold transition-all ${language === 'en' ? 'bg-pink-600 text-white' : 'text-slate-500 hover:text-slate-300'}`}>English</button>
                  <button onClick={() => setLanguage('th')} className={`px-4 py-2 rounded-lg text-xs font-bold transition-all ${language === 'th' ? 'bg-pink-600 text-white' : 'text-slate-500 hover:text-slate-300'}`}>Thai</button>
                </div>
              </div>

              <div className="pt-8 border-t border-slate-800">
                <h4 className="text-white font-bold mb-4">Diagnostics Console</h4>
                <div className="space-y-4">
                  <button onClick={() => { if(window.confirm('Clear all diagnostic history?')) setResults([]) }} className="w-full bg-rose-500/10 hover:bg-rose-500/20 text-rose-400 font-bold py-4 rounded-2xl border border-rose-500/20 transition-all text-sm">
                    Purge All Scan Data
                  </button>
                </div>
              </div>
            </section>
          </div>
        )}
      </main>

      <style>{`
        .custom-scrollbar::-webkit-scrollbar { width: 6px; }
        .custom-scrollbar::-webkit-scrollbar-thumb { background: rgba(255,255,255,0.1); border-radius: 10px; }
        .custom-scrollbar::-webkit-scrollbar-thumb:hover { background: rgba(255,255,255,0.2); }
      `}</style>
    </div>
  );
};

export default App;