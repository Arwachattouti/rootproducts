import { Link } from 'react-router-dom';

const NotFound = () => (
  <section className="mx-auto flex min-h-[50vh] max-w-3xl flex-col items-center justify-center px-4 py-16 text-center">
    <p className="text-sm font-bold uppercase tracking-[0.2em] text-[#357A32]">Erreur 404</p>
    <h1 className="mt-3 text-3xl font-semibold text-[#4B2E05]">Cette page est introuvable</h1>
    <p className="mt-3 max-w-xl text-gray-700">Le lien est peut-être incorrect ou la page a été déplacée.</p>
    <div className="mt-7 flex flex-wrap justify-center gap-3">
      <Link to="/" className="min-h-11 rounded-lg bg-[#357A32] px-5 py-3 font-semibold text-white">Accueil</Link>
      <Link to="/products" className="min-h-11 rounded-lg border border-[#357A32] px-5 py-3 font-semibold text-[#357A32]">Voir la boutique</Link>
      <Link to="/panier" className="min-h-11 rounded-lg border border-gray-400 px-5 py-3 font-semibold">Mon panier</Link>
    </div>
  </section>
);

export default NotFound;
