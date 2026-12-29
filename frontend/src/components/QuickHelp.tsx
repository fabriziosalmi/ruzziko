import { useState } from 'react';
import { HelpCircle, X } from 'lucide-react';

const SECTIONS: { title: string; body: string }[] = [
  {
    title: 'Schieramento iniziale',
    body: 'A turno: prima rivendichi un territorio libero (1 armata), poi continui ad aggiungere armate sui tuoi territori finché tutti hanno schierato il proprio totale iniziale. In modalità random, lo skip lo fa il server.'
  },
  {
    title: 'Rinforzi (DRAFT)',
    body: 'A inizio turno ricevi armate = max(3, territori/3) + bonus dei continenti che possiedi interamente. Puoi cambiare 3 carte: 3 cannoni = +4, 3 fanti = +6, 3 cavalli = +8, 3 diverse = +10, jolly + 2 = +12. Bonus +2 armate sui territori delle carte che possiedi.'
  },
  {
    title: 'Attacco',
    body: 'Da un tuo territorio (≥2 armate) verso uno confinante nemico. Tiri fino a 3 dadi rossi (max source-1). Il difensore tira fino a 3 blu (max target). I dadi alti si confrontano in coppie ordinate; in pareggio il difensore vince. Conquistando, scegli quante armate spostare (min = dadi attaccanti sopravvissuti, max = source-1). Conquistare ≥1 territorio = pesca 1 carta a fine turno.'
  },
  {
    title: 'Spostamento (FORTIFY)',
    body: 'Puoi spostare armate fra due tuoi territori confinanti, lasciando almeno 1 nel territorio sorgente. Termina il turno.'
  },
  {
    title: 'Vittoria',
    body: 'Ognuno ha un obiettivo segreto (territori / coppie di continenti / elimina-colore). Si vince appena la condizione è soddisfatta dopo una conquista.'
  },
];

export const QuickHelp = () => {
  const [open, setOpen] = useState(false);
  return (
    <>
      <button
        onClick={() => setOpen(true)}
        className="text-xs px-3 py-2 border border-border/50 bg-white/5 rounded-lg hover:bg-white/10 transition-all font-bold flex items-center gap-1.5"
        title="Regole rapide (?)"
        aria-label="Apri regole rapide"
      >
        <HelpCircle size={14} />
        Regole
      </button>
      {open && (
        <div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-sm flex items-center justify-center p-4" role="dialog" aria-modal="true" aria-label="Guida rapida" onClick={() => setOpen(false)}>
          <div className="bg-card w-full max-w-2xl max-h-[85vh] overflow-y-auto rounded-xl border border-border shadow-2xl" onClick={e => e.stopPropagation()}>
            <div className="sticky top-0 bg-card flex justify-between items-center px-6 py-4 border-b z-10">
              <h2 className="text-lg font-black uppercase tracking-wide flex items-center gap-2">
                <HelpCircle size={20} className="text-primary" /> Regole rapide
              </h2>
              <button onClick={() => setOpen(false)} className="p-1 rounded hover:bg-muted" aria-label="Chiudi">
                <X size={20} />
              </button>
            </div>
            <div className="p-6 space-y-5">
              {SECTIONS.map(s => (
                <section key={s.title}>
                  <h3 className="text-sm font-black uppercase tracking-wider text-primary mb-1.5">
                    {s.title}
                  </h3>
                  <p className="text-sm text-muted-foreground leading-relaxed">{s.body}</p>
                </section>
              ))}
            </div>
          </div>
        </div>
      )}
    </>
  );
};
