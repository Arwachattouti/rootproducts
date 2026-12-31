import { useEffect } from 'react';
import { ArrowRight, CheckCircle2, Clock3, FileText, Handshake, Leaf, MapPin, ShieldCheck, Store } from 'lucide-react';
import { Helmet } from 'react-helmet-async';
import { Link, useLocation } from 'react-router-dom';
import { isIsolatedPreview } from '../../features/partnerPreview/sandbox';
import { partnerPolicyDraft, proposedPartnerConditions } from '../../features/partnerPreview/partnerPolicy';

const steps = [
  { number: '01', title: 'Vous candidatez', text: 'Présentez votre activité, vos produits et vos capacités en quelques étapes.', icon: FileText },
  { number: '02', title: 'Nous échangeons', text: 'Notre équipe étudie votre dossier et vous contacte pour la suite.', icon: Handshake },
  { number: '03', title: 'Vous vendez', text: 'Après validation et contractualisation, votre savoir-faire rejoint la boutique.', icon: Store },
];

const conditionsToConfirm: ReadonlyArray<readonly [string, string]> = [
  ['Commission et assiette', 'À confirmer avant ouverture des candidatures.'],
  ['Frais éventuels', 'À confirmer avant ouverture des candidatures.'],
  ['Préparation et reversement', 'Délais et modalités à confirmer.'],
  ['Retours et réclamations', 'Politique et prise en charge à confirmer.'],
  ['Délai de réponse à une candidature', 'À confirmer avant ouverture des candidatures.'],
];

const Partenaires = () => {
  const preview = isIsolatedPreview();
  const { hash } = useLocation();
  useEffect(() => {
    if (hash === '#conditions' || hash === '#fonctionnement') {
      document.getElementById(hash.slice(1))?.scrollIntoView({ behavior: 'smooth' });
    }
  }, [hash]);
  return (
    <div className="bg-white text-[#4B2E05]">
      <Helmet>
        <title>Devenir producteur partenaire | ROOT history</title>
        <meta name="description" content="Découvrez le parcours pour proposer vos produits du terroir à ROOT history." />
        {preview && <meta name="robots" content="noindex, nofollow" />}
      </Helmet>

      <section className="mx-auto grid max-w-7xl items-center gap-10 px-4 pb-14 pt-10 sm:px-6 sm:pb-20 sm:pt-16 lg:grid-cols-2 lg:gap-16 lg:px-8">
        <div>
          <p className="mb-5 flex items-center gap-2 text-xs font-bold uppercase tracking-[0.2em] text-[#357A32]"><Leaf className="h-4 w-4" aria-hidden="true" /> Partenariat producteurs</p>
          <h1 className="max-w-2xl font-seasons text-4xl leading-[1.12] sm:text-5xl xl:text-6xl">Votre savoir-faire a une histoire à partager.</h1>
          <p className="mt-6 max-w-xl text-base leading-7 text-[#5f655d] sm:text-lg">Vous cultivez, transformez ou créez des produits du terroir tunisien ? Présentez votre activité à ROOT history et construisons ensemble une collaboration transparente.</p>
          <div className="mt-8 flex flex-wrap gap-3">
            <Link to="/partenaires/candidature" className="inline-flex min-h-12 items-center justify-center gap-2 rounded-xl bg-[#357A32] px-6 py-3 text-sm font-bold text-white transition hover:bg-[#285f26] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#357A32]">
              {preview ? 'Essayer la candidature' : 'Découvrir la candidature'} <ArrowRight className="h-4 w-4" aria-hidden="true" />
            </Link>
            <a href="#fonctionnement" className="inline-flex min-h-12 items-center rounded-xl border border-[#cfc8b9] px-6 py-3 text-sm font-semibold hover:border-[#357A32] hover:text-[#357A32]">Comment ça marche</a>
          </div>
          <p className="mt-5 text-sm text-[#677263]">Une candidature ne vaut pas engagement commercial.</p>
        </div>
        <div className="relative overflow-hidden rounded-[2rem] bg-[#eff4ed]">
          <img src="/images/home-1280.webp" alt="Sélection de produits du terroir tunisien" className="aspect-[5/4] w-full object-cover" />
          <div className="absolute bottom-4 left-4 right-4 rounded-2xl bg-white/95 p-4 shadow-sm backdrop-blur sm:bottom-6 sm:left-6 sm:right-6 sm:p-5">
            <p className="text-xs font-bold uppercase tracking-[0.15em] text-[#357A32]">De la terre à la table</p>
            <p className="mt-1 font-seasons text-lg">Des produits, des personnes, un terroir.</p>
          </div>
        </div>
      </section>

      <section id="fonctionnement" className="scroll-mt-44 bg-[#f5f8f2] py-16 sm:py-20">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <p className="text-xs font-bold uppercase tracking-[0.18em] text-[#357A32]">Un parcours simple</p>
          <h2 className="mt-3 font-seasons text-3xl sm:text-4xl">Trois étapes pour se rencontrer</h2>
          <div className="mt-9 grid gap-4 md:grid-cols-3">
            {steps.map(({ number, title, text, icon: Icon }) => (
              <article key={number} className="rounded-2xl border border-[#dde8d8] bg-white p-6 sm:p-7">
                <div className="flex items-center justify-between"><Icon className="h-7 w-7 text-[#357A32]" aria-hidden="true" /><span className="font-seasons text-2xl text-[#97ae90]">{number}</span></div>
                <h3 className="mt-7 font-seasons text-2xl">{title}</h3>
                <p className="mt-3 text-sm leading-6 text-[#5f655d]">{text}</p>
              </article>
            ))}
          </div>
        </div>
      </section>

      <section id="conditions" className="scroll-mt-44 mx-auto grid max-w-7xl gap-10 px-4 py-16 sm:px-6 sm:py-20 lg:grid-cols-[0.85fr_1.15fr] lg:px-8">
        <div>
          <p className="text-xs font-bold uppercase tracking-[0.18em] text-[#357A32]">La transparence d’abord</p>
          <h2 className="mt-3 font-seasons text-3xl sm:text-4xl">Les conditions du partenariat</h2>
          <p className="mt-5 max-w-md text-sm leading-7 text-[#5f655d]">{preview ? 'Voici une proposition de travail modifiable, à valider avec ROOT avant toute ouverture réelle. Elle ne constitue ni un contrat ni une offre commerciale.' : 'Les conditions commerciales doivent être précisées et validées avant l’ouverture des candidatures.'}</p>
          <p className="mt-5 inline-flex items-start gap-2 rounded-xl bg-amber-50 px-4 py-3 text-sm leading-6 text-amber-900"><ShieldCheck className="mt-0.5 h-5 w-5 shrink-0" aria-hidden="true" /> {preview ? 'Proposition provisoire et non contractuelle.' : 'Conditions non contractuelles et incomplètes.'}</p>
        </div>
        <dl className="divide-y divide-[#e6e9e2] rounded-2xl border border-[#e6e9e2] bg-white px-5 sm:px-7">
          {(preview ? proposedPartnerConditions : conditionsToConfirm).map(([label, value]) => <div key={label} className="grid gap-1 py-5 sm:grid-cols-2 sm:gap-5"><dt className="font-semibold">{label}</dt><dd className="text-sm leading-6 text-[#6a7167]">{value}</dd></div>)}
        </dl>
      </section>

      <section className="border-y border-[#e7ebe4] bg-[#fbfcfa] py-16 sm:py-20">
        <div className="mx-auto grid max-w-7xl gap-10 px-4 sm:px-6 lg:grid-cols-2 lg:gap-20 lg:px-8">
          <div>
            <p className="text-xs font-bold uppercase tracking-[0.18em] text-[#357A32]">Avant de commencer</p>
            <h2 className="mt-3 font-seasons text-3xl sm:text-4xl">Préparez votre candidature</h2>
            <p className="mt-5 max-w-lg text-sm leading-7 text-[#5f655d]">Nous demandons la commune de votre activité, jamais votre adresse précise sur une page publique. Vos documents fiscaux restent privés.</p>
            <div className="mt-7 flex items-center gap-2 text-sm font-semibold text-[#357A32]"><MapPin className="h-5 w-5" aria-hidden="true" /> Commune d’activité uniquement</div>
          </div>
          <ul className="space-y-4">
            {['Votre identité ou celle de votre structure et un contact professionnel', 'Vos catégories, votre capacité et vos délais de préparation', 'Un à trois exemples de produits, avec leurs photos', 'Votre matricule fiscal et sa pièce justificative si applicable', 'Votre préférence : dépôt ROOT ou expédition directe'].map((item) => (
              <li key={item} className="flex gap-3 rounded-xl border border-[#e7ebe4] bg-white p-4 text-sm leading-6"><CheckCircle2 className="mt-0.5 h-5 w-5 shrink-0 text-[#357A32]" aria-hidden="true" /><span>{item}</span></li>
            ))}
          </ul>
        </div>
      </section>

      <section className="mx-auto flex max-w-7xl flex-col items-start justify-between gap-6 px-4 py-16 sm:px-6 sm:py-20 lg:flex-row lg:items-end lg:px-8">
        <div className="max-w-2xl"><p className="text-xs font-bold uppercase tracking-[0.18em] text-[#357A32]">Des histoires authentiques</p><h2 className="mt-3 font-seasons text-3xl sm:text-4xl">Des portraits réels, avec leur accord.</h2><p className="mt-4 text-sm leading-7 text-[#5f655d]">Cette page ne présente aucun portrait fictif comme un partenariat réel. Les portraits vérifiés seront sélectionnés avec les producteurs concernés.</p></div>
        <Link to="/producteurs" className="inline-flex min-h-12 shrink-0 items-center gap-2 rounded-xl border border-[#a9b8a4] px-5 py-3 text-sm font-semibold hover:border-[#357A32] hover:text-[#357A32]">Découvrir les producteurs <ArrowRight className="h-4 w-4" aria-hidden="true" /></Link>
      </section>

      <section className="bg-[#315f32] px-4 py-14 text-white sm:px-6 sm:py-16">
        <div className="mx-auto flex max-w-7xl flex-col items-start justify-between gap-6 lg:flex-row lg:items-center">
          <div><h2 className="font-seasons text-3xl sm:text-4xl">Parlons de votre projet.</h2><p className="mt-3 flex items-center gap-2 text-sm text-white/85"><Clock3 className="h-4 w-4" aria-hidden="true" /> {preview ? `Délai indicatif proposé : ${partnerPolicyDraft.responseBusinessDays} jours ouvrés après réception d’un dossier complet.` : 'Le délai de réponse sera publié après validation.'}</p></div>
          <Link to="/partenaires/candidature" className="inline-flex min-h-12 items-center gap-2 rounded-xl bg-white px-6 py-3 text-sm font-bold text-[#315f32] hover:bg-[#eef5eb]">{preview ? 'Essayer la candidature' : 'Découvrir la candidature'} <ArrowRight className="h-4 w-4" aria-hidden="true" /></Link>
        </div>
      </section>
    </div>
  );
};

export default Partenaires;
