import { useState, type FormEvent } from 'react';
import { ArrowLeft, ArrowRight, CheckCircle2, LockKeyhole, Plus, Trash2 } from 'lucide-react';
import { Helmet } from 'react-helmet-async';
import { Link } from 'react-router-dom';
import { usePartnerDemo, type ApplicationInput, type ExampleProduct } from '../../features/partnerPreview/PartnerDemoContext';
import { isIsolatedPreview } from '../../features/partnerPreview/sandbox';
import { partnerPolicyDraft } from '../../features/partnerPreview/partnerPolicy';

const inputClass = 'mt-2 block w-full rounded-xl border border-[#d5ddd1] bg-white px-4 py-3 text-sm text-[#293227] outline-none placeholder:text-[#969e93] focus:border-[#357A32] focus:ring-2 focus:ring-[#357A32]/15';
const labelClass = 'block text-sm font-semibold text-[#344331]';
const blankForm = (): ApplicationInput => ({
  businessName: '', contactName: '', email: '', phone: '', locality: '', fiscalNumber: '', fiscalDocumentName: '',
  categories: '', examples: [{ name: '', photoName: '' }], capacity: '', preparationDelay: '', shippingMode: 'root', social: '', accepted: false, website: '',
});

const demoForm = (): ApplicationInput => ({
  businessName: 'Coopérative fictive', contactName: 'Personne fictive', email: 'exemple@exemple.invalid', phone: '00 000 000', locality: 'Commune fictive',
  fiscalNumber: '', fiscalDocumentName: '', categories: 'Huiles et condiments', examples: [{ name: 'Produit fictif', photoName: 'exemple-fictif.jpg' }],
  capacity: 'Petites séries — exemple', preparationDelay: 'À convenir — exemple', shippingMode: 'root', social: '', accepted: false, website: '',
});

const PartnerApplication = () => {
  const preview = isIsolatedPreview();
  const { submitApplication } = usePartnerDemo();
  const [form, setForm] = useState<ApplicationInput>(blankForm);
  const [sent, setSent] = useState(false);
  const [error, setError] = useState('');
  const set = <K extends keyof ApplicationInput,>(key: K, value: ApplicationInput[K]) => setForm((current) => ({ ...current, [key]: value }));
  const updateExample = (index: number, patch: Partial<ExampleProduct>) => set('examples', form.examples.map((item, i) => i === index ? { ...item, ...patch } : item));

  const onFile = (file: File | undefined, kind: 'photo' | 'fiscal', index = 0) => {
    if (!file) return;
    const types = kind === 'photo' ? ['image/jpeg', 'image/png', 'image/webp'] : ['application/pdf', 'image/jpeg', 'image/png'];
    if (!types.includes(file.type) || file.size > 2 * 1024 * 1024) {
      if (kind === 'fiscal') set('fiscalDocumentName', '');
      else updateExample(index, { photoName: '' });
      setError(kind === 'photo' ? 'Choisissez une image JPEG, PNG ou WebP de 2 Mo maximum.' : 'Choisissez un document PDF, JPEG ou PNG de 2 Mo maximum.');
      return;
    }
    setError('');
    // Dans cet aperçu, seul le nom est conservé en mémoire ; le fichier n’est pas envoyé.
    if (kind === 'fiscal') set('fiscalDocumentName', file.name);
    else updateExample(index, { photoName: file.name });
  };

  const onSubmit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!preview) return;
    if (!form.accepted || form.examples.some((item) => !item.name.trim() || !item.photoName)) {
      setError('Ajoutez un nom et une photo à chaque exemple et cochez la case de simulation.');
      return;
    }
    if (form.fiscalNumber.trim() && !form.fiscalDocumentName) {
      setError('Ajoutez le justificatif privé correspondant au matricule fiscal.');
      return;
    }
    submitApplication(form);
    setError('');
    setSent(true);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  if (!preview) return (
    <div className="mx-auto max-w-3xl px-4 py-16 sm:px-6">
      <Helmet><title>Candidature partenaire | ROOT history</title><meta name="robots" content="noindex, nofollow" /></Helmet>
      <Link to="/partenaires" className="text-sm font-semibold text-[#357A32] underline underline-offset-4">← Retour aux partenariats</Link>
      <h1 className="mt-8 font-seasons text-4xl text-[#4B2E05]">Candidatures en préparation</h1>
      <p className="mt-5 leading-7 text-gray-600">Le formulaire sera ouvert après publication des conditions partenaires et mise en place des protections nécessaires aux documents privés. Aucune information n’est collectée pour le moment.</p>
    </div>
  );

  if (sent) return (
    <div className="mx-auto max-w-2xl px-4 py-16 sm:px-6">
      <Helmet><title>Candidature simulée | ROOT history</title><meta name="robots" content="noindex, nofollow" /></Helmet>
      <div className="rounded-3xl border border-[#dce9d8] bg-[#f5faf3] p-8 text-center sm:p-12">
        <CheckCircle2 className="mx-auto h-12 w-12 text-[#357A32]" aria-hidden="true" />
        <h1 className="mt-5 font-seasons text-3xl text-[#4B2E05]">Candidature simulée</h1>
        <p className="mt-4 leading-7 text-[#52604f]">L’aperçu est enregistré uniquement dans la mémoire de cet onglet. Aucun dossier ni e-mail réel n’a été envoyé. La proposition de réponse sous {partnerPolicyDraft.responseBusinessDays} jours ouvrés reste à valider.</p>
        <div className="mt-7 flex flex-wrap justify-center gap-3"><Link to="/apercu/candidatures" className="rounded-xl bg-[#357A32] px-5 py-3 text-sm font-bold text-white">Voir le suivi admin simulé</Link><Link to="/partenaires" className="rounded-xl border border-[#b7c6b2] px-5 py-3 text-sm font-semibold text-[#315f32]">Retour</Link></div>
      </div>
    </div>
  );

  return (
    <div className="bg-[#f8faf7] py-10 text-[#4B2E05] sm:py-16">
      <Helmet><title>Simulation de candidature | ROOT history</title><meta name="robots" content="noindex, nofollow" /></Helmet>
      <div className="mx-auto max-w-4xl px-4 sm:px-6">
        <Link to="/partenaires" className="inline-flex items-center gap-2 text-sm font-semibold text-[#357A32]"><ArrowLeft className="h-4 w-4" aria-hidden="true" /> Retour aux partenariats</Link>
        <div className="mt-7 flex flex-wrap items-end justify-between gap-4"><div><p className="text-xs font-bold uppercase tracking-[0.18em] text-[#357A32]">Simulation · candidature</p><h1 className="mt-3 font-seasons text-4xl sm:text-5xl">Présentez votre activité.</h1><p className="mt-4 max-w-2xl text-sm leading-7 text-[#647061]">Un aperçu du parcours, sans envoi réel. Ne renseignez aucune donnée personnelle ni aucun document réel.</p></div><button type="button" onClick={() => { setForm(demoForm()); setError(''); }} className="rounded-xl border border-[#abc0a5] bg-white px-4 py-2.5 text-sm font-semibold text-[#315f32]">Remplir avec un exemple fictif</button></div>
        <form onSubmit={onSubmit} className="mt-9 space-y-5">
          <div className="absolute left-[-10000px] top-auto h-px w-px overflow-hidden" aria-hidden="true"><label htmlFor="partner-website">Site web</label><input id="partner-website" type="text" tabIndex={-1} autoComplete="off" value={form.website} onChange={(e) => set('website', e.target.value)} /></div>
          <section className="rounded-3xl border border-[#e1e9de] bg-white p-6 sm:p-8"><p className="text-xs font-bold uppercase tracking-widest text-[#6f8d69]">01 · Votre activité</p><h2 className="mt-2 font-seasons text-2xl">Parlons de vous</h2><div className="mt-6 grid gap-5 sm:grid-cols-2">
            <label className={labelClass}>Nom de la structure ou du producteur *<input required maxLength={120} className={inputClass} value={form.businessName} onChange={(e) => set('businessName', e.target.value)} /></label>
            <label className={labelClass}>Nom du contact professionnel *<input required maxLength={120} className={inputClass} value={form.contactName} onChange={(e) => set('contactName', e.target.value)} /></label>
            <label className={labelClass}>E-mail professionnel *<input required type="email" maxLength={254} className={inputClass} value={form.email} onChange={(e) => set('email', e.target.value)} /></label>
            <label className={labelClass}>Téléphone professionnel *<input required maxLength={30} type="tel" className={inputClass} value={form.phone} onChange={(e) => set('phone', e.target.value)} /></label>
            <label className={`${labelClass} sm:col-span-2`}>Commune d’activité *<input required maxLength={100} className={inputClass} placeholder="Commune et gouvernorat, sans adresse précise" value={form.locality} onChange={(e) => set('locality', e.target.value)} /><span className="mt-2 block text-xs font-normal text-[#71806c]">N’indiquez ni rue, ni numéro, ni coordonnées GPS.</span></label>
          </div></section>

          <section className="rounded-3xl border border-[#e1e9de] bg-white p-6 sm:p-8"><p className="text-xs font-bold uppercase tracking-widest text-[#6f8d69]">02 · Vos produits</p><h2 className="mt-2 font-seasons text-2xl">Votre savoir-faire</h2><div className="mt-6 space-y-5">
            <label className={labelClass}>Catégories envisagées *<input required maxLength={200} className={inputClass} placeholder="Ex. huiles, confitures, épices" value={form.categories} onChange={(e) => set('categories', e.target.value)} /></label>
            <fieldset><legend className={labelClass}>Un à trois exemples de produits *</legend><div className="mt-3 space-y-3">{form.examples.map((example, index) => <div key={index} className="grid gap-3 rounded-2xl bg-[#f7faf5] p-4 sm:grid-cols-[1fr_1fr_auto] sm:items-end"><label className={labelClass}>Nom du produit {index + 1}<input required className={inputClass} maxLength={120} value={example.name} onChange={(e) => updateExample(index, { name: e.target.value })} /></label><label className={labelClass}>Photo (simulation)<input type="file" accept="image/jpeg,image/png,image/webp" className="mt-2 block w-full text-xs" onChange={(e) => onFile(e.target.files?.[0], 'photo', index)} /><span className="mt-2 block break-all text-xs font-normal text-[#657260]">{example.photoName || 'JPEG, PNG ou WebP · 2 Mo max'}</span></label>{form.examples.length > 1 && <button type="button" aria-label={`Supprimer le produit ${index + 1}`} className="rounded-lg p-2 text-red-700 hover:bg-red-50" onClick={() => set('examples', form.examples.filter((_, i) => i !== index))}><Trash2 className="h-5 w-5" /></button>}</div>)}</div>{form.examples.length < 3 && <button type="button" onClick={() => set('examples', [...form.examples, { name: '', photoName: '' }])} className="mt-3 inline-flex items-center gap-1 text-sm font-semibold text-[#357A32]"><Plus className="h-4 w-4" /> Ajouter un produit</button>}</fieldset>
            <div className="grid gap-5 sm:grid-cols-2"><label className={labelClass}>Capacité annoncée *<input required maxLength={160} className={inputClass} placeholder="Ex. quantité par mois" value={form.capacity} onChange={(e) => set('capacity', e.target.value)} /></label><label className={labelClass}>Délai de préparation annoncé *<input required maxLength={100} className={inputClass} placeholder="Ex. délai en jours" value={form.preparationDelay} onChange={(e) => set('preparationDelay', e.target.value)} /></label></div>
            <fieldset><legend className={labelClass}>Mode d’expédition préféré *</legend><div className="mt-3 flex flex-wrap gap-5 text-sm"><label className="flex items-center gap-2"><input type="radio" name="shipping" checked={form.shippingMode === 'root'} onChange={() => set('shippingMode', 'root')} /> Dépôt ROOT</label><label className="flex items-center gap-2"><input type="radio" name="shipping" checked={form.shippingMode === 'producer'} onChange={() => set('shippingMode', 'producer')} /> Expédition directe</label></div></fieldset>
          </div></section>

          <section className="rounded-3xl border border-[#e1e9de] bg-white p-6 sm:p-8"><p className="text-xs font-bold uppercase tracking-widest text-[#6f8d69]">03 · Informations complémentaires</p><h2 className="mt-2 font-seasons text-2xl">Pour compléter votre dossier</h2><div className="mt-6 grid gap-5 sm:grid-cols-2"><label className={labelClass}>Matricule fiscal, si applicable<input autoComplete="off" maxLength={100} className={inputClass} value={form.fiscalNumber} onChange={(e) => set('fiscalNumber', e.target.value)} /><span className="mt-2 flex items-center gap-1 text-xs font-normal text-[#71806c]"><LockKeyhole className="h-3.5 w-3.5" /> Prévu privé à terme ; aucune donnée réelle dans l’aperçu.</span></label><label className={labelClass}>Justificatif fiscal privé, si applicable<input type="file" accept="application/pdf,image/jpeg,image/png" className="mt-3 block w-full text-xs" onChange={(e) => onFile(e.target.files?.[0], 'fiscal')} /><span className="mt-2 block break-all text-xs font-normal text-[#71806c]">{form.fiscalDocumentName || 'PDF, JPEG ou PNG · 2 Mo max'}</span></label><label className={`${labelClass} sm:col-span-2`}>Réseaux ou site professionnel (facultatif)<input maxLength={300} className={inputClass} value={form.social} onChange={(e) => set('social', e.target.value)} /></label></div></section>

          <section className="rounded-3xl border border-[#e1e9de] bg-white p-6 sm:p-8"><h2 className="font-seasons text-2xl">Avant de terminer</h2><p className="mt-3 text-sm leading-6 text-[#647061]">Les conditions proposées sont provisoires et restent à valider ; aucune condition contractuelle n’est acceptée dans cette simulation. <Link to="/partenaires#conditions" target="_blank" rel="noopener noreferrer" className="font-semibold text-[#357A32] underline">Voir la proposition de conditions (nouvel onglet)</Link>.</p><label className="mt-5 flex items-start gap-3 text-sm leading-6"><input type="checkbox" required className="mt-1 h-4 w-4 accent-[#357A32]" checked={form.accepted} onChange={(e) => set('accepted', e.target.checked)} /><span>Je comprends qu’il s’agit d’une simulation et que les conditions définitives restent à publier. *</span></label>{error && <p role="alert" className="mt-4 rounded-xl bg-red-50 px-4 py-3 text-sm text-red-800">{error}</p>}<button type="submit" className="mt-6 inline-flex min-h-12 items-center gap-2 rounded-xl bg-[#357A32] px-6 py-3 text-sm font-bold text-white hover:bg-[#285f26]">Simuler l’envoi <ArrowRight className="h-4 w-4" aria-hidden="true" /></button><p className="mt-3 text-xs text-[#738070]">Aucun e-mail, fichier ou dossier n’est envoyé. L’aperçu disparaît au rechargement.</p></section>
        </form>
      </div>
    </div>
  );
};

export default PartnerApplication;
