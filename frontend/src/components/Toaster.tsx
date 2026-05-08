import { useToastStore } from '../store/useToastStore';
import { AlertCircle, CheckCircle, Info } from 'lucide-react';

export const Toaster = () => {
  const { toasts, dismiss } = useToastStore();
  if (toasts.length === 0) return null;
  return (
    <div className="fixed bottom-6 right-6 z-[100] flex flex-col gap-3 max-w-sm">
      {toasts.map(t => {
        const Icon = t.kind === 'error' ? AlertCircle : t.kind === 'success' ? CheckCircle : Info;
        return (
          <div
            key={t.id}
            onClick={() => dismiss(t.id)}
            className={`flex items-center gap-3 px-4 py-3 rounded-xl shadow-[0_8px_30px_rgb(0,0,0,0.5)] cursor-pointer text-sm font-bold border backdrop-blur-2xl transition-all hover:scale-[1.02] active:scale-95 animate-in slide-in-from-right-8 fade-in duration-300 ${
              t.kind === 'error'
                ? 'bg-red-950/60 text-red-100 border-red-500/40'
                : t.kind === 'success'
                ? 'bg-emerald-950/60 text-emerald-100 border-emerald-500/40'
                : 'bg-black/60 text-white border-white/20'
            }`}
          >
            <Icon size={18} className={t.kind === 'error' ? 'text-red-400' : t.kind === 'success' ? 'text-emerald-400' : 'text-primary'} />
            <span className="flex-1 drop-shadow-md">{t.msg}</span>
          </div>
        );
      })}
    </div>
  );
};
