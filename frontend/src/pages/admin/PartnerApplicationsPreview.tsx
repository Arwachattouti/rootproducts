import { useState } from 'react';
import { AlertTriangle, CheckCircle2, FileText, Mail, Search } from 'lucide-react';
import { Helmet } from 'react-helmet-async';
import { Link } from 'react-router-dom';
import { usePartnerDemo, type ApplicationStatus } from '../../features/partnerPreview/PartnerDemoContext';
import { traceabilitySummary } from '../../features/partnerPreview/traceability';

const statusLabels: Record<ApplicationStatus, string> = { new: 'Nouveau', discussion: 'En échange', approved: 'Approuvé', refused: 'Refusé', contracted: 'Contractualisé' };
const inputClass = 'w-full rounded-xl border border-gray-300 bg-white px-3 py-2.5 text-sm outline-none focus:border-[#357A32] focus:ring-2 focus:ring-[#357A32]/15';
const buttonClass = 'rounded-xl border border-gray-300 bg-white px-4 py-2.5 text-sm font-semibold text-gray-800 hover:border-[#357A32] hover:text-[#357A32] disabled:cursor-not-allowed disabled:opacity-50';

/** Écran fictif : aucun accès administrateur ou traitement réel n'est activé. */
const PartnerApplicationsPreview = () => {
  const { applications, changeApplication, toggleChecklist, products, saveProduct, workshops, saveWorkshop, portrait, savePortrait } = usePartnerDemo();
  const [tab, setTab] = useState<'applications' | 'reviews'>('applications');
  const [filter, setFilter] = useState('all');
  const [search, setSearch] = useState('');
  const [selected, setSelected] = useState<string | null>(null);
  const [note, setNote] = useState('');
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const filtered = applications.filter((item) => (filter === 'all' || item.status === filter) && [item.businessName, item.contactName, item.email, item.locality].join(' ').toLowerCase().includes(search.toLowerCase()));
  const current = filtered.find((item) => item.id === selected) || filtered[0] || null;
  const submittedCount = products.filter((item) => item.status === 'submitted').length + workshops.filter((item) => item.status === 'submitted').length + (portrait.status === 'submitted' ? 1 : 0);

  const act = (status: ApplicationStatus) => {
    if (!current) return;
    if ((status === 'discussion' || status === 'refused') && !note.trim()) {
      setError('Renseignez le message ou le motif avant de continuer.');
      return;
    }
    if (status === 'approved' && (!current.checklist.identity || !current.checklist.products || (current.fiscalNumber && !current.checklist.fiscal))) {
      setError('Vérifiez les documents requis dans la checklist avant l’approbation.');
      return;
    }
    changeApplication(current.id, status, note.trim());
    setNote('');
    setError('');
  };
  const rejectReason = () => window.prompt('Motif du refus (simulation)')?.trim() || '';

  return <div className="min-h-screen bg-[#f6f8f5] px-4 py-10 text-[#273424] sm:px-6">
    <Helmet><title>Candidatures · simulation admin | ROOT history</title><meta name="robots" content="noindex, nofollow" /></Helmet>
    <div className="mx-auto max-w-7xl">
      <div className="flex flex-wrap items-start justify-between gap-4"><div><p className="text-xs font-bold uppercase tracking-[0.16em] text-[#63815d]">Administration · simulation</p><h1 className="mt-2 font-seasons text-4xl text-[#4B2E05]">Candidatures partenaires</h1><p className="mt-3 max-w-3xl text-sm leading-6 text-[#687566]">Aucun compte, document ni e-mail réel n’est créé. L’état est conservé uniquement dans cet onglet jusqu’au rechargement.</p></div><div className="flex flex-wrap gap-2"><Link to="/products" className={buttonClass}>Voir Nos produits</Link><Link to="/partenaires" className={buttonClass}>Retour à la page partenaire</Link></div></div>
      {notice && <p role="status" className="mt-5 rounded-xl bg-[#eaf5e7] p-4 text-sm text-[#285f26]">{notice}</p>}
      <div className="mt-8 flex flex-wrap gap-2 border-b border-[#dce5d9] pb-3"><button type="button" className={`${buttonClass} ${tab === 'applications' ? '!border-[#357A32] !bg-[#edf5eb] !text-[#285f26]' : ''}`} onClick={() => setTab('applications')}>Candidatures ({applications.length})</button><button type="button" className={`${buttonClass} ${tab === 'reviews' ? '!border-[#357A32] !bg-[#edf5eb] !text-[#285f26]' : ''}`} onClick={() => setTab('reviews')}>Contenus à valider ({submittedCount})</button></div>
      {tab === 'applications' ? <>
        <div className="mt-6 grid gap-3 sm:grid-cols-[1fr_230px]"><label className="relative"><span className="sr-only">Rechercher une candidature</span><Search className="pointer-events-none absolute left-3 top-3 h-4 w-4 text-gray-500" /><input className={`${inputClass} !pl-9`} placeholder="Rechercher par nom, commune ou e-mail" value={search} onChange={(e) => setSearch(e.target.value)} /></label><label><span className="sr-only">Filtrer par statut</span><select className={inputClass} value={filter} onChange={(e) => setFilter(e.target.value)}><option value="all">Tous les statuts</option>{Object.entries(statusLabels).map(([value, label]) => <option key={value} value={value}>{label}</option>)}</select></label></div>
        <div className="mt-5 grid items-start gap-5 lg:grid-cols-[0.8fr_1.2fr]">
          <div className="space-y-3">{filtered.length ? filtered.map((application) => <button type="button" key={application.id} onClick={() => { setSelected(application.id); setNote(''); setError(''); }} className={`w-full rounded-2xl border bg-white p-5 text-left transition hover:border-[#80a579] ${current?.id === application.id ? 'border-[#357A32] ring-1 ring-[#357A32]/20' : 'border-[#e0e8dd]'}`}><span className="flex items-start justify-between gap-3"><strong>{application.businessName}</strong><span className="rounded-full bg-[#eef5eb] px-2.5 py-1 text-xs font-semibold text-[#315f32]">{statusLabels[application.status]}</span></span><span className="mt-2 block text-sm text-gray-500">{application.locality} · {application.contactName}</span><span className="mt-2 block text-xs text-gray-400">{application.id}</span></button>) : <div className="rounded-2xl border border-dashed border-gray-300 bg-white p-8 text-sm text-gray-600">Aucune candidature ne correspond.</div>}</div>
          {current && <section aria-label="Détail de la candidature" className="rounded-2xl border border-[#e0e8dd] bg-white p-6 sm:p-7"><div className="flex flex-wrap justify-between gap-3"><div><p className="text-xs font-bold uppercase tracking-wider text-[#71846c]">Dossier fictif</p><h2 className="mt-2 font-seasons text-2xl text-[#4B2E05]">{current.businessName}</h2><p className="mt-1 text-sm text-gray-500">{current.id} · {statusLabels[current.status]}</p></div><FileText className="h-7 w-7 text-[#6a9062]" aria-hidden="true" /></div>
            <dl className="mt-6 grid gap-4 text-sm sm:grid-cols-2">{[['Contact', current.contactName], ['E-mail', current.email], ['Téléphone', current.phone], ['Commune', current.locality], ['Catégories', current.categories], ['Capacité', current.capacity], ['Préparation', current.preparationDelay], ['Expédition', current.shippingMode === 'root' ? 'Dépôt ROOT' : 'Expédition directe'], ['Réseaux', current.social], ['Matricule fiscal privé', current.fiscalNumber]].filter(([, value]) => value.trim()).map(([label, value]) => <div key={label}><dt className="text-xs font-semibold uppercase tracking-wider text-gray-500">{label}</dt><dd className="mt-1 break-words">{value}</dd></div>)}</dl>
            <div className="mt-6 rounded-xl bg-[#f8faf7] p-4"><h3 className="font-semibold">Exemples et pièces privées</h3><ul className="mt-2 space-y-1 text-sm text-gray-600">{current.examples.map((example, index) => <li key={index}>{example.name} · {example.photoName || 'photo non fournie'}</li>)}<li>Justificatif fiscal : {current.fiscalDocumentName || 'non fourni'}</li></ul><p className="mt-2 text-xs text-gray-500">Simulation : les fichiers ne sont ni envoyés ni stockés.</p></div>
            <fieldset className="mt-6"><legend className="font-semibold">Checklist des documents</legend><div className="mt-3 space-y-2 text-sm">{([['identity', 'Identité / structure vérifiée'], ['fiscal', 'Justificatif fiscal vérifié, si applicable'], ['products', 'Exemples de produits examinés']] as const).map(([key, label]) => <label key={key} className="flex gap-2"><input type="checkbox" checked={current.checklist[key]} onChange={() => toggleChecklist(current.id, key)} className="accent-[#357A32]" /> {label}</label>)}</div></fieldset>
            {current.refusalReason && <p className="mt-5 rounded-xl bg-red-50 p-4 text-sm text-red-800"><strong>Motif de refus :</strong> {current.refusalReason}</p>}
            <label className="mt-6 block text-sm font-semibold">Message de complément ou motif de refus<textarea rows={3} className={`${inputClass} mt-2`} value={note} onChange={(e) => setNote(e.target.value)} placeholder="Texte simulé, aucun e-mail ne sera envoyé" /></label>
            {error && <p role="alert" className="mt-3 rounded-xl bg-red-50 p-3 text-sm text-red-800">{error}</p>}
            <div className="mt-5 flex flex-wrap gap-2"><button type="button" className={buttonClass} onClick={() => act('discussion')}>Demander un complément</button><button type="button" className="rounded-xl bg-[#357A32] px-4 py-2.5 text-sm font-semibold text-white hover:bg-[#285f26]" onClick={() => act('approved')}>Approuver</button><button type="button" className={buttonClass} onClick={() => act('refused')}>Refuser</button><button type="button" disabled={current.status !== 'approved'} className={buttonClass} onClick={() => act('contracted')}>Contractualisé</button></div>
            <div className="mt-6 border-t border-gray-100 pt-5"><h3 className="flex items-center gap-2 text-sm font-semibold"><Mail className="h-4 w-4" /> Historique simulé</h3><ul className="mt-2 space-y-1 text-xs leading-5 text-gray-500">{current.notifications.map((message, index) => <li key={index}>{message}</li>)}</ul></div>
          </section>}
        </div>
      </> : <section className="mt-6 space-y-4">
        <div className="rounded-2xl border border-amber-200 bg-amber-50 p-4 text-sm text-amber-900"><AlertTriangle className="mr-2 inline h-4 w-4" /> Validation simulée : aucun contenu n’est publié sur le site réel.</div>
        {portrait.status === 'submitted' && <article className="rounded-2xl border border-[#e0e8dd] bg-white p-5"><p className="text-xs font-bold uppercase text-[#6c8466]">Portrait</p><h2 className="mt-2 font-seasons text-xl">{portrait.name}</h2><p className="mt-2 text-sm text-gray-600">{portrait.locality} · {portrait.specialty}</p><div className="mt-4 flex gap-2"><button type="button" className={buttonClass} onClick={() => savePortrait({ ...portrait, status: 'approved', refusalReason: '' })}>Approuver</button><button type="button" className={buttonClass} onClick={() => { const reason = rejectReason(); if (reason) savePortrait({ ...portrait, status: 'refused', refusalReason: reason }); }}>Refuser avec motif</button></div></article>}
        {products.filter((item) => item.status === 'submitted').map((item) => <article key={item.id} className="rounded-2xl border border-[#e0e8dd] bg-white p-5"><p className="text-xs font-bold uppercase text-[#6c8466]">Produit</p><h2 className="mt-2 font-seasons text-xl">{item.name}</h2><p className="mt-2 text-sm text-gray-600">{item.category} · {item.price} DT · {item.origin}</p><dl aria-label="Traçabilité proposée" className="mt-4 grid gap-3 rounded-xl bg-[#f8fbf7] p-4 text-sm sm:grid-cols-2">{traceabilitySummary(item.traceability).map(([label, value]) => <div key={label}><dt className="font-semibold text-gray-600">{label}</dt><dd className="mt-1 whitespace-pre-wrap break-words">{value || 'Non renseigné'}</dd></div>)}</dl><div className="mt-4 flex gap-2"><button type="button" className={buttonClass} onClick={() => { saveProduct({ ...item, status: 'approved', refusalReason: '' }); setNotice('Produit d’exemple ajouté à Nos produits dans cet aperçu seulement.'); }}>Approuver</button><button type="button" className={buttonClass} onClick={() => { const reason = rejectReason(); if (reason) saveProduct({ ...item, status: 'refused', refusalReason: reason }); }}>Refuser avec motif</button></div></article>)}
        {workshops.filter((item) => item.status === 'submitted').map((item) => <article key={item.id} className="rounded-2xl border border-[#e0e8dd] bg-white p-5"><p className="text-xs font-bold uppercase text-[#6c8466]">Atelier</p><h2 className="mt-2 font-seasons text-xl">{item.title}</h2><p className="mt-2 text-sm text-gray-600">{item.date} · {item.locality} · {item.capacity} places</p><div className="mt-4 flex gap-2"><button type="button" className={buttonClass} onClick={() => saveWorkshop({ ...item, status: 'approved', refusalReason: '' })}>Approuver</button><button type="button" className={buttonClass} onClick={() => { const reason = rejectReason(); if (reason) saveWorkshop({ ...item, status: 'refused', refusalReason: reason }); }}>Refuser avec motif</button></div></article>)}
        {submittedCount === 0 && <div className="rounded-2xl border border-dashed border-gray-300 bg-white p-10 text-center text-sm text-gray-600"><CheckCircle2 className="mx-auto mb-3 h-8 w-8 text-[#87a780]" /> Aucun contenu en attente dans cette simulation. <Link className="font-semibold text-[#357A32] underline" to="/producteur">Ouvrir l’espace producteur</Link>.</div>}
      </section>}
    </div>
  </div>;
};

export default PartnerApplicationsPreview;
