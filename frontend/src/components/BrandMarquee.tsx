import React from 'react';

const BrandMarquee: React.FC = () => {
  const words = [
    "Authenticité", 
    "Tradition", 
    "Terroir Tunisien", 
    "Durabilité", 
    "Qualité Premium", 
    "Savoir-faire",
    "Naturel",
    "Héritage"
  ];

  return (
    <div className="bg-[#4B2E05] py-4 overflow-hidden border-y border-[#357A32]/30">
      <div className="flex animate-marquee whitespace-nowrap">
        {[...Array(2)].map((_, i) => (
          <div key={i} className="flex items-center">
            {words.map((word, index) => (
              <React.Fragment key={index}>
                <span className="text-[#F5F2EA] font-seasons text-xl md:text-2xl mx-8 uppercase tracking-widest">
                  {word}
                </span>
                <span className="text-[#357A32] text-2xl">✦</span>
              </React.Fragment>
            ))}
          </div>
        ))}
      </div>
      
      <style>{`
        @keyframes marquee {
          0% { transform: translateX(0); }
          100% { transform: translateX(-50%); }
        }
        .animate-marquee {
          display: flex;
          width: fit-content;
          animation: marquee 30s linear infinite;
        }
      `}</style>
    </div>
  );
};

export default BrandMarquee;
