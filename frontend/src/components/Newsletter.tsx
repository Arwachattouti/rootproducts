import React, { useState } from 'react';
import { Send, CheckCircle2, AlertCircle } from 'lucide-react';

const Newsletter: React.FC = () => {
  const [email, setEmail] = useState('');
  const [website, setWebsite] = useState('');
  const [status, setStatus] = useState<'idle' | 'loading' | 'success' | 'error'>('idle');
  const [message, setMessage] = useState('');

  // C-08 : inscription réelle via POST /api/newsletter (plus de simulation)
  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setStatus('loading');
    setMessage('');
    try {
      const res = await fetch('/api/newsletter', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'include',
        body: JSON.stringify({ email, website }),
      });
      const data = await res.json().catch(() => null);
      if (!res.ok) throw new Error(data?.message || 'Inscription impossible');
      setMessage(data?.message || 'Inscription enregistrée. Merci !');
      setStatus('success');
    } catch (err) {
      setMessage(err instanceof Error ? err.message : 'Impossible de vous inscrire pour le moment.');
      setStatus('error');
    }
  };

  return (
    <section className="py-20 bg-white relative overflow-hidden">
      {/* Éléments de design en arrière-plan */}
      <div className="absolute top-0 right-0 w-64 h-64 bg-[#357A32]/5 rounded-full -translate-y-1/2 translate-x-1/2 blur-3xl"></div>
      <div className="absolute bottom-0 left-0 w-96 h-96 bg-[#4B2E05]/5 rounded-full translate-y-1/2 -translate-x-1/2 blur-3xl"></div>

      <div className="max-w-5xl mx-auto px-4 relative z-10">
        <div className="bg-[#F5F2EA] rounded-[2rem] p-8 md:p-16 shadow-2xl border border-[#4B2E05]/10 flex flex-col md:flex-row items-center gap-12">
          
          <div className="flex-1 text-center md:text-left">
            <h2 className="font-seasons text-3xl md:text-5xl text-[#4B2E05] mb-6 leading-tight">
              Rejoignez notre <br />
              <span className="text-[#357A32] italic">Héritage Culinaire</span>
            </h2>
            <p className="font-seasons text-lg text-[#4B2E05]/70 max-w-md">
              Inscrivez-vous pour recevoir des recettes traditionnelles, des nouvelles de nos récoltes et des offres exclusives.
            </p>
          </div>

          <div className="flex-1 w-full max-w-md">
            {status === 'success' ? (
              <div className="bg-white p-8 rounded-2xl shadow-xl border border-green-100 flex flex-col items-center text-center animate-in fade-in zoom-in duration-500">
                <CheckCircle2 className="h-16 w-16 text-[#357A32] mb-4" />
                <h3 className="font-seasons text-2xl text-[#4B2E05] mb-2 text-balance">Bienvenue dans la famille !</h3>
                <p className="text-gray-500">{message || 'Vous recevrez bientôt nos premiers trésors.'}</p>
              </div>
            ) : (
              <form onSubmit={handleSubmit} className="space-y-4">
                {/* Honeypot anti-bot (invisible pour les humains) */}
                <input
                  type="text"
                  name="website"
                  value={website}
                  onChange={(e) => setWebsite(e.target.value)}
                  tabIndex={-1}
                  autoComplete="off"
                  className="hidden"
                  aria-hidden="true"
                />
                <div className="relative group">
                  <input
                    type="email"
                    required
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="Votre adresse email"
                    aria-label="Votre adresse email"
                    className="w-full bg-white border-2 border-transparent focus:border-[#357A32] rounded-2xl py-5 px-6 outline-none shadow-lg transition-all text-lg font-seasons placeholder:text-gray-500"
                  />
                  <button
                    type="submit"
                    disabled={status === 'loading'}
                    className="absolute right-3 top-1/2 -translate-y-1/2 bg-[#4B2E05] hover:bg-[#357A32] text-white p-3 rounded-xl transition-all duration-300 hover:scale-105 active:scale-95 disabled:opacity-50"
                  >
                    {status === 'loading' ? (
                      <div className="h-6 w-6 border-2 border-white/30 border-t-white rounded-full animate-spin"></div>
                    ) : (
                      <Send className="h-6 w-6" />
                    )}
                  </button>
                </div>
                {status === 'error' && (
                  <p className="flex items-center gap-2 text-sm text-red-600 font-seasons" role="alert">
                    <AlertCircle className="h-4 w-4 shrink-0" /> {message}
                  </p>
                )}
                {/* P1-12 : la promesse est désormais tenue — chaque e-mail
                    contient un lien vers /newsletter/desinscription?token=…,
                    et l'adresse peut aussi être retirée sur demande. */}
                <p className="text-[10px] text-gray-600 text-center font-seasons uppercase tracking-wider">
                  Nous respectons votre vie privée. Chaque e-mail comporte un lien de
                  désinscription en un clic.
                </p>
              </form>
            )}
          </div>
        </div>
      </div>
    </section>
  );
};

export default Newsletter;
