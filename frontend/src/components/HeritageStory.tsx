import { Link } from 'react-router-dom';
import { ArrowRight } from 'lucide-react';
import { useScrollReveal } from '../hooks/useScrollReveal';

const HeritageStory = () => {
  const story = useScrollReveal(0.15);

  return (
    <section className="relative bg-white py-20 sm:py-32">
      <div ref={story.ref} className={`mx-auto max-w-7xl px-4 transition-all duration-700 sm:px-6 ${story.isVisible ? 'opacity-100' : 'translate-y-4 opacity-0'}`}>
        <div className="grid gap-10 lg:grid-cols-[1fr_2fr] lg:gap-20">
          <div>
            <p className="mb-5 inline-block rounded-full bg-[#357A32]/10 px-4 py-1.5 text-xs font-bold uppercase tracking-widest text-[#357A32]">Terroir tunisien</p>
            <h2 className="font-seasons text-4xl leading-tight text-[#4B2E05] md:text-6xl">Notre histoire</h2>
            <div className="mt-7 h-1.5 w-24 rounded bg-[#357A32]" />
            <p className="mt-7 font-seasons text-lg italic text-[#4B2E05]/70">Des produits locaux et des savoir-faire à découvrir.</p>
          </div>
          <div className="space-y-7 font-seasons text-lg leading-relaxed text-[#4B2E05] md:text-2xl">
            <p><strong className="text-[#357A32]">ROOT history</strong> met en avant les produits de terroir tunisiens et les traditions locales.</p>
            <p>La boutique rassemble des produits proposés par de petites entreprises et des acteurs agricoles tunisiens.</p>
            <Link to="/about" className="group inline-flex min-h-11 items-center gap-3 rounded-full bg-[#4B2E05] px-7 py-3 text-[#F5F2EA] transition-colors hover:bg-[#357A32] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2">
              Découvrir notre histoire <ArrowRight className="h-5 w-5 transition-transform group-hover:translate-x-1" />
            </Link>
          </div>
        </div>
      </div>
    </section>
  );
};

export default HeritageStory;
