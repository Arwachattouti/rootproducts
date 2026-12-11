import React, { useMemo, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import {
  AlertTriangle,
  BookOpen,
  CalendarDays,
  Download,
  MapPin,
  Pencil,
  Plus,
  Sprout,
  Trash2,
  Upload,
  X,
} from 'lucide-react';
import { Helmet } from 'react-helmet-async';
import {
  NOTEBOOK_IMAGES,
  addProducer,
  getNotebookImage,
  loadNotebook,
  parseProductsText,
  removeProducer,
  saveNotebook,
  updateProducer,
  validateImageFile,
  type NotebookImageId,
  type NotebookProducer,
  type NotebookProducerInput,
} from '../../features/atelier/producerNotebook';
import { productImage } from '../../utils/productImage';

/**
 * Atelier « Carnets de terroir » — collection de démonstration de portraits
 * illustrés, modifiable librement dans le navigateur (localStorage).
 * Aucun produit n'y est achetable, rien n'y est publié dans la boutique.
 * Mode aperçu lecture seule : ?apercu=1
 */

const SERIF = { fontFamily: "Georgia, 'Times New Roman', serif" } as React.CSSProperties;

interface FormState {
  name: string;
  locality: string;
  knowHow: string;
  season: string;
  history: string;
  productsText: string;
  image: NotebookImageId | 'custom';
  customImageDataUrl?: string;
}

const emptyForm: FormState = {
  name: '',
  locality: '',
  knowHow: '',
  season: '',
  history: '',
  productsText: '',
  image: 'miel',
};

const toFormState = (producer: NotebookProducer): FormState => ({
  name: producer.name,
  locality: producer.locality,
  knowHow: producer.knowHow,
  season: producer.season,
  history: producer.history,
  productsText: producer.products.join('\n'),
  image: producer.image,
  customImageDataUrl: producer.customImageDataUrl,
});

const AtelierProducteurs: React.FC = () => {
  const [searchParams] = useSearchParams();
  const isPreview = searchParams.get('apercu') === '1';

  const [producers, setProducers] = useState<NotebookProducer[]>(() => loadNotebook());
  const [editMode, setEditMode] = useState(true);
  const readOnly = isPreview || !editMode;

  const [knowHowFilter, setKnowHowFilter] = useState('Tout');
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [formOpen, setFormOpen] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [form, setForm] = useState<FormState>(emptyForm);
  const [formError, setFormError] = useState('');
  const [saveError, setSaveError] = useState(false);
  const [confirmingDeleteId, setConfirmingDeleteId] = useState<string | null>(null);
  const [notice, setNotice] = useState('');

  const persist = (next: NotebookProducer[]) => {
    setProducers(next);
    const ok = saveNotebook(next);
    setSaveError(!ok);
    return ok;
  };

  const knowHows = useMemo(
    () => ['Tout', ...Array.from(new Set(producers.map((p) => p.knowHow).filter(Boolean)))],
    [producers],
  );
  const filtered =
    knowHowFilter === 'Tout' ? producers : producers.filter((p) => p.knowHow === knowHowFilter);
  const featured = producers[0];
  const selected = producers.find((p) => p.id === selectedId) ?? null;

  const openAddForm = () => {
    setEditingId(null);
    setForm(emptyForm);
    setFormError('');
    setFormOpen(true);
  };

  const openEditForm = (producer: NotebookProducer) => {
    setEditingId(producer.id);
    setForm(toFormState(producer));
    setFormError('');
    setFormOpen(true);
  };

  const closeForm = () => {
    setFormOpen(false);
    setEditingId(null);
    setFormError('');
  };

  const handleImageFile = (file: File | null) => {
    if (!file) return;
    const error = validateImageFile(file);
    if (error) {
      setFormError(error);
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      setForm((prev) => ({ ...prev, image: 'custom', customImageDataUrl: String(reader.result) }));
      setFormError('');
    };
    reader.onerror = () => setFormError('Impossible de lire ce fichier image.');
    reader.readAsDataURL(file);
  };

  const submitForm = (e: React.FormEvent) => {
    e.preventDefault();
    if (!form.name.trim() || !form.locality.trim() || !form.knowHow.trim() || !form.history.trim()) {
      setFormError('Nom, localité, savoir-faire et histoire sont requis.');
      return;
    }
    if (form.image === 'custom' && !form.customImageDataUrl) {
      setFormError('Choisissez une illustration ou importez une photo.');
      return;
    }
    const input: NotebookProducerInput = {
      name: form.name.trim(),
      locality: form.locality.trim(),
      knowHow: form.knowHow.trim(),
      season: form.season.trim(),
      history: form.history.trim(),
      products: parseProductsText(form.productsText),
      image: form.image,
      customImageDataUrl: form.image === 'custom' ? form.customImageDataUrl : undefined,
      exampleLabel: editingId
        ? producers.find((p) => p.id === editingId)?.exampleLabel
        : 'Exemple créé dans l’atelier',
    };
    const next = editingId ? updateProducer(producers, editingId, input) : addProducer(producers, input);
    const ok = persist(next);
    closeForm();
    if (ok) {
      setNotice(editingId ? 'Fiche modifiée et enregistrée dans ce navigateur.' : 'Fiche ajoutée et enregistrée dans ce navigateur.');
      if (editingId) setSelectedId(editingId);
    }
  };

  const handleDelete = (id: string) => {
    const next = removeProducer(producers, id);
    const ok = persist(next);
    setConfirmingDeleteId(null);
    setSelectedId(null);
    if (ok) setNotice('Fiche supprimée (uniquement dans ce navigateur).');
  };

  const handleExport = () => {
    const blob = new Blob([JSON.stringify(producers, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = 'carnets-de-terroir.json';
    link.click();
    URL.revokeObjectURL(url);
  };

  const inputCls =
    'w-full bg-white border border-olive-fonce/30 rounded-xl px-4 py-3 text-sm focus:outline-none focus:ring-2 focus:ring-olive-fonce/40 focus:border-olive-fonce';
  const labelCls = 'block text-xs uppercase tracking-widest text-olive-fonce font-semibold mb-1.5';

  return (
    <div className="min-h-screen" style={{ backgroundColor: '#FAF5E9', color: '#3E2F16' }}>
      <Helmet>
        <title>Carnets de terroir — Atelier de démonstration | ROOT history</title>
        <meta
          name="description"
          content="Atelier de démonstration ROOT history : portraits illustrés de producteurs, collection fictive modifiable dans votre navigateur. Aucun produit commandable."
        />
        {/* P1-8 : page de DÉMONSTRATION. Elle n'est plus liée depuis le site
            public, plus présente au sitemap, et les robots ne doivent pas
            l'indexer : elle ne doit jamais être confondue avec l'annuaire réel
            des producteurs ni apparaître dans une recherche de marque. */}
        <meta name="robots" content="noindex, nofollow" />
      </Helmet>

      {/* En-tête atelier */}
      <header className="sticky top-0 z-40 border-b border-olive-fonce/20" style={{ backgroundColor: '#FAF5E9' }}>
        <div className="max-w-6xl mx-auto px-4 sm:px-6 h-16 flex items-center justify-between gap-3">
          <Link to="/" className="flex items-center gap-2" style={SERIF}>
            <Sprout className="h-6 w-6 text-olive-fonce" aria-hidden="true" />
            <span className="text-lg sm:text-xl font-bold tracking-wide">ROOT history</span>
            <span className="hidden sm:inline text-olive-fonce">· Carnets de terroir</span>
          </Link>
          {isPreview ? (
            <span className="inline-flex items-center gap-2 text-xs sm:text-sm font-semibold text-olive-fonce border border-olive-fonce/40 rounded-full px-3 py-1.5">
              <BookOpen className="h-4 w-4" /> Aperçu — lecture seule
            </span>
          ) : (
            <button
              type="button"
              onClick={() => setEditMode((v) => !v)}
              aria-pressed={editMode}
              className={`inline-flex items-center gap-2 text-xs sm:text-sm font-semibold rounded-full px-3 sm:px-4 py-2 transition-colors ${
                editMode
                  ? 'bg-olive-fonce text-white hover:bg-terre'
                  : 'border border-olive-fonce/50 text-olive-fonce hover:bg-olive-fonce/10'
              }`}
            >
              <Pencil className="h-4 w-4" /> Atelier d’édition {editMode ? 'activé' : 'désactivé'}
            </button>
          )}
        </div>
      </header>

      <main className="max-w-6xl mx-auto px-4 sm:px-6 pb-20">
        {/* Titre */}
        <div className="pt-10 pb-6 text-center">
          <p className="text-xs uppercase tracking-[0.3em] text-olive-fonce font-semibold mb-2">
            Atelier de démonstration
          </p>
          <h1 className="text-4xl sm:text-5xl font-bold mb-3" style={SERIF}>
            Carnets de terroir
          </h1>
          <p className="max-w-2xl mx-auto text-sm sm:text-base opacity-80">
            Des portraits illustrés pour imaginer la rubrique « Nos producteurs » :
            une personne, un lieu, un savoir-faire — puis ses produits.
          </p>
        </div>

        {saveError && (
          <div
            role="alert"
            className="mb-6 flex items-start gap-3 bg-red-50 border border-red-300 text-red-800 rounded-2xl px-4 py-3 text-sm"
          >
            <AlertTriangle className="h-5 w-5 shrink-0 mt-0.5" aria-hidden="true" />
            <span>
              <strong>Échec d’enregistrement.</strong> Les modifications récentes n’ont pas pu être
              conservées dans ce navigateur (stockage plein ou indisponible). Elles resteront
              affichées le temps de la page, mais seront perdues au rechargement.
            </span>
          </div>
        )}
        {notice && !saveError && (
          <p role="status" className="mb-6 bg-olive-fonce/10 border border-olive-fonce/30 text-terre rounded-2xl px-4 py-3 text-sm">
            {notice}
          </p>
        )}

        {/* Portrait à la une */}
        {featured && (
          <section className="grid md:grid-cols-2 gap-0 rounded-3xl overflow-hidden border border-olive-fonce/20 shadow-sm bg-white mb-6">
            <img
              src={productImage(getNotebookImage(featured).src, 960)}
              alt={getNotebookImage(featured).alt}
              width={960}
              height={640}
              decoding="async"
              className="w-full h-64 md:h-full object-cover"
            />
            <div className="p-6 sm:p-10 flex flex-col justify-center">
              <p className="text-xs uppercase tracking-[0.25em] text-olive-fonce font-semibold mb-2">
                À la une{featured.exampleLabel ? ` · ${featured.exampleLabel}` : ''}
              </p>
              <h2 className="text-3xl sm:text-4xl font-bold mb-3" style={SERIF}>
                {featured.name}
              </h2>
              <p className="flex flex-wrap items-center gap-x-3 gap-y-1 text-sm mb-4 opacity-85">
                <span className="inline-flex items-center gap-1.5">
                  <MapPin className="h-4 w-4 text-olive-fonce" /> {featured.locality}
                </span>
                <span aria-hidden="true">·</span>
                <span>{featured.knowHow}</span>
                {featured.season && (
                  <>
                    <span aria-hidden="true">·</span>
                    <span className="inline-flex items-center gap-1.5">
                      <CalendarDays className="h-4 w-4 text-olive-fonce" /> {featured.season}
                    </span>
                  </>
                )}
              </p>
              <p className="text-sm sm:text-base leading-relaxed opacity-85 mb-6 line-clamp-4">
                {featured.history}
              </p>
              <div>
                <button
                  type="button"
                  data-testid="fiche-une-lire"
                  onClick={() => { setConfirmingDeleteId(null); setSelectedId(featured.id); }}
                  className="inline-flex items-center gap-2 bg-olive-fonce hover:bg-terre text-white font-semibold px-5 py-3 rounded-full transition-colors"
                >
                  <BookOpen className="h-4 w-4" /> Lire le portrait
                </button>
              </div>
            </div>
          </section>
        )}

        {/* Mention démonstration */}
        <p className="text-center text-xs sm:text-sm border border-dashed border-olive-fonce/40 rounded-2xl px-4 py-3 mb-10 bg-white/60">
          <strong>Collection de démonstration :</strong> photos d’illustration, produits
          illustratifs <strong>non commandables</strong>, modifications conservées uniquement dans
          ce navigateur — ni synchronisées entre appareils, ni publiées dans la boutique.
        </p>

        {/* Barre d'annuaire */}
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 mb-5">
          <div>
            <h2 className="text-2xl sm:text-3xl font-bold" style={SERIF}>
              L’annuaire
            </h2>
            <p className="text-sm opacity-75">
              {producers.length} fiche{producers.length > 1 ? 's' : ''}
              {knowHowFilter !== 'Tout' ? ` · savoir-faire : ${knowHowFilter}` : ''}
            </p>
          </div>
          {!readOnly && (
            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                onClick={openAddForm}
                className="inline-flex items-center gap-2 bg-olive-fonce hover:bg-terre text-white text-sm font-semibold px-4 py-2.5 rounded-full transition-colors"
              >
                <Plus className="h-4 w-4" /> Nouvelle fiche
              </button>
              <button
                type="button"
                onClick={handleExport}
                className="inline-flex items-center gap-2 border border-olive-fonce/50 text-olive-fonce hover:bg-olive-fonce/10 text-sm font-semibold px-4 py-2.5 rounded-full transition-colors"
              >
                <Download className="h-4 w-4" /> Exporter en JSON
              </button>
            </div>
          )}
        </div>

        {/* Filtre par savoir-faire */}
        {producers.length > 0 && (
          <div className="flex flex-wrap gap-2 mb-8" role="group" aria-label="Filtrer par savoir-faire">
            {knowHows.map((knowHow) => (
              <button
                key={knowHow}
                type="button"
                onClick={() => setKnowHowFilter(knowHow)}
                aria-pressed={knowHowFilter === knowHow}
                className={`text-sm font-semibold rounded-full px-4 py-2 transition-colors ${
                  knowHowFilter === knowHow
                    ? 'bg-olive-fonce text-white'
                    : 'bg-white border border-olive-fonce/35 text-terre hover:bg-olive-fonce/10'
                }`}
              >
                {knowHow}
              </button>
            ))}
          </div>
        )}

        {/* Cartes */}
        {producers.length === 0 ? (
          <div className="text-center bg-white border border-olive-fonce/20 rounded-3xl p-10 sm:p-14">
            <BookOpen className="h-10 w-10 text-olive-fonce mx-auto mb-4" aria-hidden="true" />
            <h3 className="text-2xl font-bold mb-2" style={SERIF}>
              Aucune fiche pour le moment
            </h3>
            <p className="text-sm opacity-80 max-w-md mx-auto mb-6">
              Vous avez supprimé toutes les fiches de cet atelier : ce choix est
              conservé dans ce navigateur, rien ne sera ré-importé automatiquement.
            </p>
            {!readOnly && (
              <button
                type="button"
                onClick={openAddForm}
                className="inline-flex items-center gap-2 bg-olive-fonce hover:bg-terre text-white font-semibold px-5 py-3 rounded-full transition-colors"
              >
                <Plus className="h-4 w-4" /> Ajouter une fiche
              </button>
            )}
          </div>
        ) : filtered.length === 0 ? (
          <p className="text-center opacity-80 py-10">
            Aucune fiche pour ce savoir-faire. Choisissez « Tout » pour voir toute la collection.
          </p>
        ) : (
          <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
            {filtered.map((producer) => {
              const image = getNotebookImage(producer);
              return (
                <button
                  key={producer.id}
                  type="button"
                  data-testid={`fiche-${producer.id}`}
                  onClick={() => { setConfirmingDeleteId(null); setSelectedId(producer.id); }}
                  className="text-left bg-white border border-olive-fonce/20 rounded-3xl overflow-hidden shadow-sm hover:shadow-md transition-shadow group"
                >
                  <span className="relative block">
                    <img
                      src={productImage(image.src, 640)}
                      alt={image.alt}
                      width={640}
                      height={352}
                      className="w-full h-44 object-cover group-hover:scale-[1.02] transition-transform duration-500"
                      loading="lazy"
                      decoding="async"
                    />
                    {producer.exampleLabel && (
                      <span className="absolute top-3 left-3 bg-[#FAF5E9]/95 text-terre text-[11px] font-bold uppercase tracking-wider rounded-full px-3 py-1">
                        {producer.exampleLabel}
                      </span>
                    )}
                  </span>
                  <span className="block p-5">
                    <span className="block text-xl font-bold mb-1" style={SERIF}>{producer.name}</span>
                    <span className="flex items-center gap-1.5 text-sm text-olive-fonce mb-1">
                      <MapPin className="h-4 w-4" /> {producer.locality}
                    </span>
                    <span className="block text-sm opacity-80">
                      {producer.knowHow}{producer.season ? ` · ${producer.season}` : ''}
                    </span>
                  </span>
                </button>
              );
            })}
          </div>
        )}

        <p className="text-center mt-12">
          <Link to="/producteurs" className="text-sm font-semibold text-olive-fonce underline underline-offset-4 hover:text-terre">
            Voir la rubrique publique « Nos producteurs »
          </Link>
        </p>
      </main>

      {/* Détail d'une fiche */}
      {selected && (
        <div className="fixed inset-0 z-50 bg-black/50 flex items-end sm:items-center justify-center p-0 sm:p-6" role="dialog" aria-modal="true" aria-label={`Portrait de ${selected.name}`}>
          <div className="bg-[#FAF5E9] w-full sm:max-w-2xl max-h-[92vh] overflow-y-auto rounded-t-3xl sm:rounded-3xl shadow-2xl">
            <div className="relative">
              <img
                src={productImage(getNotebookImage(selected).src, 960)}
                alt={getNotebookImage(selected).alt}
                width={960}
                height={720}
                decoding="async"
                className="w-full h-60 sm:h-72 object-cover"
              />
              <button
                type="button"
                onClick={() => { setSelectedId(null); setConfirmingDeleteId(null); }}
                aria-label="Fermer le portrait"
                className="absolute top-4 right-4 bg-white/95 rounded-full p-2 shadow hover:bg-white"
              >
                <X className="h-5 w-5" />
              </button>
              {selected.exampleLabel && (
                <span className="absolute top-4 left-4 bg-[#FAF5E9]/95 text-terre text-[11px] font-bold uppercase tracking-wider rounded-full px-3 py-1">
                  {selected.exampleLabel}
                </span>
              )}
            </div>
            <div className="p-6 sm:p-8">
              <h3 className="text-3xl font-bold mb-2" style={SERIF}>{selected.name}</h3>
              <p className="flex flex-wrap items-center gap-x-3 gap-y-1 text-sm mb-5 opacity-85">
                <span className="inline-flex items-center gap-1.5"><MapPin className="h-4 w-4 text-olive-fonce" /> {selected.locality}</span>
                <span aria-hidden="true">·</span><span>{selected.knowHow}</span>
                {selected.season && (<><span aria-hidden="true">·</span><span className="inline-flex items-center gap-1.5"><CalendarDays className="h-4 w-4 text-olive-fonce" /> {selected.season}</span></>)}
              </p>
              <p className="leading-relaxed mb-6">{selected.history}</p>
              <h4 className="text-sm uppercase tracking-widest font-bold text-olive-fonce mb-2">Produits illustratifs</h4>
              {selected.products.length > 0 ? (
                <ul className="list-disc pl-5 space-y-1 mb-2 text-sm sm:text-base">
                  {selected.products.map((product) => <li key={product}>{product}</li>)}
                </ul>
              ) : (
                <p className="text-sm opacity-75 mb-2">Aucun produit illustratif renseigné.</p>
              )}
              <p className="text-xs opacity-70 mb-7">
                Exemples de démonstration : ces produits ne sont pas en vente ici et ne peuvent pas être commandés depuis l’atelier.
              </p>

              {!readOnly && (
                confirmingDeleteId === selected.id ? (
                  <div className="bg-red-50 border border-red-300 rounded-2xl p-4">
                    <p className="font-semibold text-red-800 mb-3">
                      Supprimer définitivement cette fiche de l’atelier ? Cette action ne concerne que ce navigateur.
                    </p>
                    <div className="flex flex-wrap gap-2">
                      <button type="button" onClick={() => handleDelete(selected.id)} className="inline-flex items-center gap-2 bg-red-700 hover:bg-red-800 text-white text-sm font-semibold px-4 py-2.5 rounded-full">
                        <Trash2 className="h-4 w-4" /> Confirmer la suppression
                      </button>
                      <button type="button" onClick={() => setConfirmingDeleteId(null)} className="border border-olive-fonce/40 text-sm font-semibold px-4 py-2.5 rounded-full hover:bg-white">
                        Annuler
                      </button>
                    </div>
                  </div>
                ) : (
                  <div className="flex flex-wrap gap-2">
                    <button type="button" onClick={() => openEditForm(selected)} className="inline-flex items-center gap-2 bg-olive-fonce hover:bg-terre text-white text-sm font-semibold px-4 py-2.5 rounded-full">
                      <Pencil className="h-4 w-4" /> Modifier la fiche
                    </button>
                    <button type="button" onClick={() => setConfirmingDeleteId(selected.id)} className="inline-flex items-center gap-2 border border-red-400 text-red-700 hover:bg-red-50 text-sm font-semibold px-4 py-2.5 rounded-full">
                      <Trash2 className="h-4 w-4" /> Supprimer
                    </button>
                  </div>
                )
              )}
            </div>
          </div>
        </div>
      )}

      {/* Formulaire ajout / modification */}
      {formOpen && !readOnly && (
        <div className="fixed inset-0 z-50 bg-black/50 flex items-end sm:items-center justify-center p-0 sm:p-6" role="dialog" aria-modal="true" aria-label={editingId ? 'Modifier la fiche' : 'Ajouter une fiche'}>
          <form onSubmit={submitForm} className="bg-[#FAF5E9] w-full sm:max-w-2xl max-h-[92vh] overflow-y-auto rounded-t-3xl sm:rounded-3xl shadow-2xl p-6 sm:p-8">
            <div className="flex items-start justify-between mb-1">
              <h3 className="text-2xl font-bold" style={SERIF}>
                {editingId ? 'Modifier la fiche' : 'Nouvelle fiche'}
              </h3>
              <button type="button" onClick={closeForm} aria-label="Annuler et fermer" className="bg-white rounded-full p-2 shadow hover:bg-stone-100">
                <X className="h-5 w-5" />
              </button>
            </div>
            <p className="text-xs opacity-75 mb-6">
              Enregistré uniquement dans ce navigateur : ni synchronisé entre appareils, ni publié dans la boutique.
            </p>

            {formError && (
              <p role="alert" className="flex items-start gap-2 bg-red-50 border border-red-300 text-red-800 rounded-xl px-4 py-3 text-sm mb-5">
                <AlertTriangle className="h-4 w-4 shrink-0 mt-0.5" aria-hidden="true" /> {formError}
              </p>
            )}

            <div className="grid sm:grid-cols-2 gap-4 mb-4">
              <div>
                <label htmlFor="nb-name" className={labelCls}>Nom *</label>
                <input id="nb-name" className={inputCls} value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} placeholder="Ex. Ferme des Oliviers" required />
              </div>
              <div>
                <label htmlFor="nb-locality" className={labelCls}>Localité *</label>
                <input id="nb-locality" className={inputCls} value={form.locality} onChange={(e) => setForm({ ...form, locality: e.target.value })} placeholder="Ex. Nefza, Béja" required />
              </div>
              <div>
                <label htmlFor="nb-knowhow" className={labelCls}>Savoir-faire *</label>
                <input id="nb-knowhow" className={inputCls} value={form.knowHow} onChange={(e) => setForm({ ...form, knowHow: e.target.value })} placeholder="Ex. Apiculture" required />
              </div>
              <div>
                <label htmlFor="nb-season" className={labelCls}>Saison</label>
                <input id="nb-season" className={inputCls} value={form.season} onChange={(e) => setForm({ ...form, season: e.target.value })} placeholder="Ex. Printemps / été" />
              </div>
            </div>

            <div className="mb-4">
              <label htmlFor="nb-history" className={labelCls}>Histoire *</label>
              <textarea id="nb-history" className={inputCls} rows={4} value={form.history} onChange={(e) => setForm({ ...form, history: e.target.value })} placeholder="Quelques phrases sur la personne, le lieu, le savoir-faire…" required />
            </div>

            <div className="mb-5">
              <label htmlFor="nb-products" className={labelCls}>Produits illustratifs (un par ligne)</label>
              <textarea id="nb-products" className={inputCls} rows={3} value={form.productsText} onChange={(e) => setForm({ ...form, productsText: e.target.value })} placeholder={'Miel naturel extra\nMiel de romarin'} />
            </div>

            <fieldset className="mb-6">
              <legend className={labelCls}>Illustration</legend>
              <div className="grid grid-cols-3 gap-3 mb-3">
                {(Object.keys(NOTEBOOK_IMAGES) as NotebookImageId[]).map((key) => (
                  <button
                    key={key}
                    type="button"
                    onClick={() => setForm({ ...form, image: key, customImageDataUrl: undefined })}
                    aria-pressed={form.image === key}
                    className={`rounded-2xl overflow-hidden border-2 transition-all ${form.image === key ? 'border-olive-fonce ring-2 ring-olive-fonce/30' : 'border-transparent opacity-80 hover:opacity-100'}`}
                  >
                    <img
                      src={productImage(NOTEBOOK_IMAGES[key].src, 320)}
                      alt={NOTEBOOK_IMAGES[key].alt}
                      width={320}
                      height={192}
                      decoding="async"
                      className="w-full h-20 sm:h-24 object-cover"
                    />
                  </button>
                ))}
              </div>
              <label htmlFor="nb-photo" className="inline-flex items-center gap-2 border border-olive-fonce/50 text-olive-fonce hover:bg-olive-fonce/10 text-sm font-semibold px-4 py-2.5 rounded-full cursor-pointer transition-colors">
                <Upload className="h-4 w-4" /> Importer une photo (JPEG, PNG ou WebP, 600 Ko max)
              </label>
              <input
                id="nb-photo"
                type="file"
                accept="image/jpeg,image/png,image/webp"
                className="hidden"
                onChange={(e) => handleImageFile(e.target.files?.[0] ?? null)}
              />
              {form.image === 'custom' && form.customImageDataUrl && (
                <div className="mt-3">
                  <img src={form.customImageDataUrl} alt="Aperçu de la photo importée" className="w-full h-36 object-cover rounded-2xl border border-olive-fonce/30" />
                  <p className="text-xs opacity-75 mt-1.5">Aperçu de votre photo importée.</p>
                </div>
              )}
            </fieldset>

            <div className="flex flex-wrap gap-2">
              <button type="submit" className="bg-olive-fonce hover:bg-terre text-white text-sm font-semibold px-5 py-3 rounded-full transition-colors">
                {editingId ? 'Enregistrer les modifications' : 'Ajouter la fiche'}
              </button>
              <button type="button" onClick={closeForm} className="border border-olive-fonce/40 text-sm font-semibold px-5 py-3 rounded-full hover:bg-white">
                Annuler sans changement
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
};

export default AtelierProducteurs;
