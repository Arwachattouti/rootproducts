import React, { useState } from 'react';
import { Send, CheckCircle2, AlertCircle } from 'lucide-react';
import { getApiErrorMessage } from '../utils/apiError';
import { useRequestNewsletterInfoMutation } from '../state/apiService';
import { isIsolatedPreview } from '../features/partnerPreview/sandbox';

const Newsletter: React.FC = () => {
  const [email, setEmail] = useState('');
  const [website, setWebsite] = useState('');
  const [consentToContact, setConsentToContact] = useState(false);
  const [status, setStatus] = useState<'idle' | 'loading' | 'success' | 'error'>('idle');
  const [message, setMessage] = useState('');
  const [requestInfo] = useRequestNewsletterInfoMutation();

  // Le stockage existant reçoit seulement une demande de contact. Il ne
  // constitue pas un service d'abonnement ou de désinscription.
  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!consentToContact) {
      setMessage('Confirmez que vous acceptez d’être recontacté(e) au sujet de cette demande.');
      setStatus('error');
      return;
    }
    setStatus('loading');
    setMessage('');
    try {
      const result = await requestInfo({ email, website, consentToContact: true }).unwrap();
      if (!result || result.success !== true) throw new Error('Réponse du service invalide.');
      // Ne pas reprendre les anciennes réponses qui annonçaient un abonnement.
      setMessage('Votre demande est enregistrée ou a déjà été reçue. Aucun abonnement à une newsletter n’est confirmé.');
      setStatus('success');
    } catch (err) {
      setMessage(getApiErrorMessage(err, 'Impossible d’envoyer votre demande pour le moment.'));
      setStatus('error');
    }
  };

  return (
    <section className="py-20 bg-white relative overflow-hidden">
      {/* Éléments de design en arrière-plan */}
      <div className="absolute top-0 right-0 w-64 h-64 bg-[#357A32]/5 rounded-full -translate-y-1/2 translate-x-1/2 blur-3xl"></div>
      <div className="absolute bottom-0 left-0 w-96 h-96 bg-[#4B2E05]/5 rounded-full translate-y-1/2 -translate-x-1/2 blur-3xl"></div>

      <div className="max-w-5xl mx-auto px-4 relative z-10">
        <div className="bg-white rounded-[2rem] p-8 md:p-16 shadow-2xl border border-[#4B2E05]/10 flex flex-col md:flex-row items-center gap-12">
          
          <div className="flex-1 text-center md:text-left">
            <h2 className="font-seasons text-3xl md:text-5xl text-[#4B2E05] mb-6 leading-tight">
              Rejoignez notre <br />
              <span className="text-[#357A32] italic">Héritage Culinaire</span>
            </h2>
            <p className="font-seasons text-lg text-[#4B2E05]/70 max-w-md">
              La newsletter n’est pas encore active. Vous pouvez demander à être recontacté(e) à son sujet ; cette demande ne crée pas d’abonnement.
            </p>
          </div>

          <div className="flex-1 w-full max-w-md">
            {isIsolatedPreview() ? (
              <p role="status" className="rounded-2xl border border-amber-200 bg-amber-50 p-5 text-sm text-amber-900">
                Formulaire indisponible dans cet aperçu. N’y saisissez aucune donnée personnelle.
              </p>
            ) : status === 'success' ? (
              <div role="status" className="bg-white p-8 rounded-2xl shadow-xl border border-green-100 flex flex-col items-center text-center animate-in fade-in zoom-in duration-500">
                <CheckCircle2 className="h-16 w-16 text-[#357A32] mb-4" />
                <h3 className="font-seasons text-2xl text-[#4B2E05] mb-2 text-balance">Demande reçue</h3>
                <p className="text-gray-500">{message}</p>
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
                    className="w-full bg-white border-2 border-transparent focus:border-[#357A32] rounded-2xl py-5 px-6 outline-none shadow-lg transition-all text-lg font-seasons placeholder:text-gray-300"
                  />
                  <button
                    type="submit"
                    aria-label="Envoyer ma demande"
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
                <label className="flex items-start gap-2 text-sm text-gray-700">
                  <input type="checkbox" required checked={consentToContact} onChange={(event) => setConsentToContact(event.target.checked)} className="mt-1" />
                  <span>J’accepte d’être recontacté(e) au sujet de cette demande.</span>
                </label>
                {status === 'error' && (
                  <p className="flex items-center gap-2 text-sm text-red-600 font-seasons" role="alert">
                    <AlertCircle className="h-4 w-4 shrink-0" /> {message}
                  </p>
                )}
                <p className="text-xs text-gray-600 text-center font-seasons">
                  Aucune inscription à une liste de diffusion n’est effectuée par ce formulaire.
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
