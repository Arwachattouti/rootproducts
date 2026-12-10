import React, { useState } from 'react';
import {
  Loader2, AlertCircle, TrendingUp, MousePointer2, Target, BarChart3, 
  AlertTriangle, PlusCircle, Save
} from 'lucide-react';
import { useGetAdminStatsQuery, useUpsertMarketingDataMutation } from '../../state/apiService';
import { 
  AreaChart, Area, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer
} from 'recharts';
import { motion, AnimatePresence } from 'framer-motion';
import toast from 'react-hot-toast';
import { useSelector } from 'react-redux';
import { selectUser } from '../../state/slices/userSlice';

const UnifiedDashboard: React.FC = () => {
  const [activeTab, setActiveTab] = useState<'performance' | 'movement' | 'marketing'>('performance');
  const authState = useSelector(selectUser);
  const isAdmin = authState.isAuthenticated && authState.user?.role === 'admin';
  
  const { data: stats, isLoading, isError, refetch } = useGetAdminStatsQuery('30d', {
    skip: !isAdmin
  });
  
  if (isLoading) return <LoadingScreen />;
  if (isError || !stats) return <ErrorScreen refetch={refetch} />;

  return (
    <div className="space-y-8 pb-12">
      {/* 1. TOP HEADER - 8 CHIFFRES CLÉS (Règle d'une seconde) */}
      <div className="grid grid-cols-2 lg:grid-cols-4 xl:grid-cols-8 gap-4">
        <QuickStat label="CA Aujourd'hui" value={`${stats.revenueToday.toLocaleString('fr-TN')} DT`} color="emerald" />
        <QuickStat label="Visiteurs (J)" value={stats.visitorsToday} color="indigo" />
        <QuickStat label="CA Semaine" value={`${stats.revenueWeek.toLocaleString('fr-TN')} DT`} color="emerald" />
        <QuickStat label="Commandes (J)" value={stats.totalOrdersToday} color="blue" />
        <QuickStat label="Panier Moyen (AOV)" value={`${stats.avgOrderValue.toFixed(1)} DT`} color="amber" />
        <QuickStat label="Conversion" value={`${stats.conversionRate.toFixed(2)}%`} color="purple" />
        <QuickStat label="Nouv. Clients" value={stats.newCustomers} color="indigo" />
        <QuickStat label="LTV Moyenne" value={`${stats.ltv.toFixed(0)} DT`} color="emerald" />
      </div>

      {/* 2. ALERTES AUTOMATIQUES */}
      <AnimatePresence>
        {(stats.alerts.badRoas || stats.alerts.highAbandonment) && (
          <motion.div initial={{ opacity: 0, y: -20 }} animate={{ opacity: 1, y: 0 }} className="flex flex-col gap-3">
            {stats.alerts.badRoas && (
              <div className="bg-rose-50 border border-rose-200 p-4 rounded-2xl flex items-center gap-4 text-rose-800 animate-pulse">
                <AlertTriangle className="shrink-0" />
                <p className="text-sm font-black uppercase tracking-tight">ALERTE ROAS : Votre rentabilité publicitaire est passée sous le seuil critique de 2.5 !</p>
              </div>
            )}
            {stats.alerts.highAbandonment && (
              <div className="bg-amber-50 border border-amber-200 p-4 rounded-2xl flex items-center gap-4 text-amber-800">
                <AlertCircle className="shrink-0" />
                <p className="text-sm font-black uppercase tracking-tight">ALERTE FLUX : Plus de 5 paniers abandonnés au cours de la dernière heure.</p>
              </div>
            )}
          </motion.div>
        )}
      </AnimatePresence>

      {/* 3. NAVIGATION PAR ONGLETS */}
      <div className="flex p-1.5 bg-gray-100 rounded-[1.5rem] w-fit">
        <TabButton active={activeTab === 'performance'} onClick={() => setActiveTab('performance')} icon={<BarChart3 size={18} />} label="Performance" />
        <TabButton active={activeTab === 'movement'} onClick={() => setActiveTab('movement')} icon={<MousePointer2 size={18} />} label="Mouvement Clients" />
        <TabButton active={activeTab === 'marketing'} onClick={() => setActiveTab('marketing')} icon={<Target size={18} />} label="Meta Ads Pro" />
      </div>

      {/* 4. CONTENU DES ONGLETS */}
      <main>
        {activeTab === 'performance' && <PerformanceTab stats={stats} />}
        {activeTab === 'movement' && <MovementTab stats={stats} />}
        {activeTab === 'marketing' && <MarketingTab stats={stats} />}
      </main>
    </div>
  );
};

/* ─── PERFORMANCE TAB ─── */
const PerformanceTab: React.FC<{ stats: any }> = ({ stats }) => (
  <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
     <div className="lg:col-span-2 bg-white p-8 rounded-[2.5rem] border border-gray-100 shadow-sm min-h-[500px] flex flex-col">
        <h2 className="text-xl font-black text-gray-900 mb-8">Performance des Ventes</h2>
        {stats.salesHistory && stats.salesHistory.length > 0 ? (
          <div className="h-[400px] flex-1">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={stats.salesHistory}>
                <defs>
                  <linearGradient id="colorProd" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="#10b981" stopOpacity={0.3}/>
                    <stop offset="95%" stopColor="#10b981" stopOpacity={0}/>
                  </linearGradient>
                </defs>
                <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#f3f4f6" />
                <XAxis dataKey="date" hide />
                <YAxis hide />
                <Tooltip contentStyle={{ borderRadius: '16px', border: 'none', fontWeight: 'bold', boxShadow: '0 10px 15px -3px rgb(0 0 0 / 0.1)' }} />
                <Area type="monotone" dataKey="revenue" stroke="#10b981" strokeWidth={4} fillOpacity={1} fill="url(#colorProd)" />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        ) : (
          <div className="flex-1 flex flex-col items-center justify-center border-2 border-dashed border-gray-50 rounded-[2rem]">
            <BarChart3 className="text-gray-100 h-16 w-16 mb-4" />
            <p className="text-gray-400 font-black uppercase tracking-widest text-xs">Aucune donnée de vente pour cette période</p>
          </div>
        )}
     </div>
     <div className="space-y-6">
        <div className="bg-gray-900 text-white p-8 rounded-[2.5rem] shadow-xl">
           <h3 className="text-lg font-black mb-4">Répartition Catégories</h3>
           <div className="space-y-4">
              {(stats.categoryDistribution || []).map((cat: any, idx: number) => (
                <div key={idx} className="space-y-1">
                  <div className="flex justify-between text-xs font-bold text-gray-400">
                    <span>{cat.name}</span>
                    <span>{cat.value} DT</span>
                  </div>
                  <div className="h-2 bg-white/10 rounded-full overflow-hidden">
                    <div className="h-full bg-green-500" style={{ width: `${stats.totalRevenue > 0 ? Math.min(100, Math.round((Number(cat.value) / stats.totalRevenue) * 100)) : 0}%` }}></div>
                  </div>
                </div>
              ))}
           </div>
           {(!stats.categoryDistribution || stats.categoryDistribution.length === 0) && (
             <p className="text-xs font-bold text-gray-500">Aucune vente sur la période : rien à répartir.</p>
           )}
        </div>
        <div className="bg-white p-8 rounded-[2.5rem] border border-gray-100 shadow-sm flex flex-col items-center">
            <h3 className="text-lg font-black text-gray-900 mb-4">Valeur Vie Client (LTV)</h3>
            <div className="text-5xl font-black text-green-600">{stats.ltv.toFixed(1)} DT</div>
            <p className="text-xs font-bold text-gray-400 mt-2 text-center uppercase tracking-widest">Revenu moyen généré par client sur toute sa durée de vie</p>
        </div>
     </div>
  </div>
);

/* ─── MOVEMENT TAB ─── */
const MovementTab: React.FC<{ stats: any }> = ({ stats }) => (
  <div className="grid grid-cols-1 lg:grid-cols-2 gap-8">
    {/* Paniers Abandonnés */}
    <div className="bg-white p-8 rounded-[2.5rem] border border-gray-100 shadow-sm">
      <div className="flex justify-between items-center mb-8">
        <h2 className="text-xl font-black text-gray-900">Paniers Abandonnés</h2>
        <span className="px-3 py-1 bg-rose-50 text-rose-600 text-[10px] font-black uppercase rounded-lg">Priorité de relance</span>
      </div>
      <div className="space-y-4">
        {stats.abandonedCarts?.map((cart: any) => (
          <div key={cart.id} className="p-4 bg-gray-50 rounded-2xl flex justify-between items-center group hover:bg-gray-100 transition-colors">
            <div className="flex items-center gap-4">
              <div className="w-10 h-10 rounded-full bg-white flex items-center justify-center font-black text-gray-400">{cart.user?.firstName?.[0]}</div>
              <div>
                <p className="text-sm font-bold text-gray-900">{cart.user?.firstName} {cart.user?.lastName}</p>
                <p className="text-[10px] text-gray-400 font-bold uppercase">{cart.user?.phone || 'Pas de tel.'}</p>
              </div>
            </div>
            <div className="text-right">
              <p className="text-sm font-black text-gray-900">{cart.total} DT</p>
              <p className="text-[10px] text-gray-400 font-bold">{new Date(cart.date).toLocaleTimeString('fr-TN')}</p>
            </div>
          </div>
        ))}
        {(!stats.abandonedCarts || stats.abandonedCarts.length === 0) && <p className="text-center text-gray-400 py-10 font-bold">Zéro panier abandonné récent.</p>}
      </div>
    </div>

    {/* Clients Indécis (Navigation tracker) */}
    <div className="bg-white p-8 rounded-[2.5rem] border border-gray-100 shadow-sm transition-all">
      <div className="flex justify-between items-center mb-8">
        <h2 className="text-xl font-black text-gray-900">Clients Indécis</h2>
        <span className="px-3 py-1 bg-indigo-50 text-indigo-600 text-[10px] font-black uppercase rounded-lg">A vu {'>'} 2 fois un produit</span>
      </div>
      <div className="space-y-4">
        {stats.undecidedCustomers?.map((cust: any) => (
          <div key={cust._id} className="p-4 border border-gray-100 rounded-2xl flex justify-between items-center">
             <div className="flex items-center gap-4">
                <div className="w-10 h-10 rounded-full bg-indigo-50 text-indigo-600 flex items-center justify-center font-black text-xs">UTM</div>
                <div>
                   <p className="text-sm font-bold text-gray-900">{cust.firstName} {cust.lastName}</p>
                   <p className="text-xs text-indigo-500 font-bold italic">{cust.email}</p>
                </div>
             </div>
             <div className="text-right">
                <p className="text-[10px] font-black text-gray-400 uppercase tracking-widest">Origine</p>
                <p className="text-xs font-black text-gray-900">{cust.acquisitionSource || 'Organique'}</p>
             </div>
          </div>
        ))}
        {(!stats.undecidedCustomers || stats.undecidedCustomers.length === 0) && <p className="text-center text-gray-400 py-10 font-bold">Pas de comportement indécis détecté.</p>}
      </div>
    </div>
  </div>
);

/* ─── MARKETING TAB (META ADS) ─── */
const MarketingTab: React.FC<{ stats: any }> = ({ stats }) => {
  const [upsertMarketing, { isLoading: isSaving }] = useUpsertMarketingDataMutation();
  // Les champs sont gardés en texte : vider un champ ne doit jamais produire NaN.
  const [formData, setFormData] = useState({
    spend: String(stats.marketing?.spend ?? 0),
    impressions: String(stats.marketing?.impressions ?? 0),
    clicks: String(stats.marketing?.clicks ?? 0),
    orders: String(stats.marketing?.orders ?? 0),
    revenue: String(stats.marketing?.revenue ?? 0),
  });

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const number = (value: string) => {
      const parsed = Number(String(value).replace(',', '.'));
      return Number.isFinite(parsed) && parsed >= 0 ? parsed : 0;
    };
    const payload = {
      spend: number(formData.spend),
      impressions: Math.round(number(formData.impressions)),
      clicks: Math.round(number(formData.clicks)),
      orders: Math.round(number(formData.orders)),
      revenue: number(formData.revenue),
    };
    if (payload.impressions < payload.clicks) {
      toast.error('Les impressions ne peuvent pas être inférieures aux clics.');
      return;
    }
    try {
      await upsertMarketing(payload).unwrap();
      toast.success('Données Meta Ads mises à jour !');
    } catch (error) {
      toast.error('Données non enregistrées : vérifiez les valeurs saisies.');
    }
  };

  // `marketing` peut être absent (aucune saisie) : on ne déréférence jamais undefined.
  const marketing = stats.marketing || {};
  const value = (key: string, suffix = '') => {
    const raw = (marketing as Record<string, any>)[key];
    return raw === null || raw === undefined || Number.isNaN(Number(raw)) ? '—' : `${Number(raw).toFixed(2)}${suffix}`;
  };
  const meets = (key: string, target: number) => Number((marketing as Record<string, any>)[key]) >= target;

  const marketingStats = [
    { label: 'CPM', val: value('cpm'), target: '< 2.5', status: Number(marketing.cpm) > 0 && Number(marketing.cpm) < 2.5 ? 'good' : 'bad' },
    { label: 'CTR', val: value('ctr', '%'), target: '> 2.5%', status: meets('ctr', 2.5) ? 'good' : 'bad' },
    { label: 'CPC', val: value('cpc'), target: '< 0.3', status: Number(marketing.cpc) > 0 && Number(marketing.cpc) < 0.3 ? 'good' : 'bad' },
    { label: 'CR (Pub)', val: value('cr', '%'), target: '> 1.5%', status: meets('cr', 1.5) ? 'good' : 'bad' },
    { label: 'CPA', val: value('cpa'), target: 'Auto', status: 'neutral' },
    { label: 'ROAS', val: value('roas'), target: '> 2.5', status: meets('roas', 2.5) ? 'good' : 'bad' },
  ];

  return (
    <div className="grid grid-cols-1 xl:grid-cols-3 gap-8">
      {/* Saisie des données */}
      <div className="xl:col-span-3 rounded-2xl border border-amber-200 bg-amber-50 p-4 text-sm font-bold text-amber-800">
        Aucune donnée publicitaire n’est collectée automatiquement : ces chiffres sont saisis à la main.
        Tant qu’aucune saisie n’existe, les indicateurs affichent « — » et le score reste à 0 %.
      </div>
      <div className="bg-white p-8 rounded-[2.5rem] border border-gray-100 shadow-sm h-fit">
        <h2 className="text-xl font-black text-gray-900 mb-6 flex items-center gap-2">
          <PlusCircle className="text-green-600" /> Saisie Meta Ads (J)
        </h2>
        <form onSubmit={handleSubmit} className="space-y-4">
          <InputField label="Dépenses (DT)" value={formData.spend} onChange={(v: string) => setFormData({ ...formData, spend: v })} />
          <InputField integer label="Impressions" value={formData.impressions} onChange={(v: string) => setFormData({ ...formData, impressions: v })} />
          <InputField integer label="Clics" value={formData.clicks} onChange={(v: string) => setFormData({ ...formData, clicks: v })} />
          <InputField integer label="Commandes" value={formData.orders} onChange={(v: string) => setFormData({ ...formData, orders: v })} />
          <InputField label="Revenu (DT)" value={formData.revenue} onChange={(v: string) => setFormData({ ...formData, revenue: v })} />
          <button type="submit" disabled={isSaving} className="w-full bg-gray-900 text-white py-4 rounded-2xl font-black hover:bg-black transition-all flex items-center justify-center gap-2 disabled:opacity-60">
            <Save size={18} /> {isSaving ? 'ENREGISTREMENT…' : 'ENREGISTRER'}
          </button>
          <p className="text-[10px] font-bold text-gray-400 text-center">
            Chiffres relevés dans Meta Ads Manager. Aucune valeur n’est calculée ni estimée ici.
          </p>
        </form>
      </div>

      {/* DASHBOARD META PRO */}
      <div className="xl:col-span-2 bg-white p-8 rounded-[2.5rem] border border-gray-100 shadow-sm relative overflow-hidden">
        <div className="flex justify-between items-center mb-8">
           <h2 className="text-xl font-black text-gray-900">Mission Control Meta Ads</h2>
           <span className="text-[10px] font-black text-gray-400 bg-gray-50 px-3 py-1 rounded-lg uppercase tracking-widest">Valeurs Cibles Tunisie</span>
        </div>
        
        <div className="grid grid-cols-2 lg:grid-cols-3 gap-6">
          {marketingStats.map((ms, i) => (
            <div key={i} className="p-6 rounded-3xl border border-gray-50 bg-gray-50/50 block">
               <div className="flex justify-between items-start mb-2">
                  <span className="text-xs font-bold text-gray-400 uppercase tracking-tight">{ms.label}</span>
                  <span className={`text-[9px] font-black px-2 py-0.5 rounded-full ${ms.status === 'good' ? 'bg-emerald-100 text-emerald-600' : ms.status === 'bad' ? 'bg-rose-100 text-rose-600' : 'bg-gray-100 text-gray-400'}`}>
                    {ms.target}
                  </span>
               </div>
               <div className="text-2xl font-black text-gray-900 italic">{ms.val || '0.00'}</div>
            </div>
          ))}
        </div>

        <div className="mt-8 p-6 bg-gray-900 rounded-[2rem] text-white flex items-center justify-between">
           <div>
              <p className="text-[10px] font-black text-gray-400 uppercase tracking-widest mb-1">Impact Global (Aujourd'hui)</p>
              <h3 className="text-xl font-black">
                Score de Performance : {Number.isFinite(Number(stats.marketing?.roas))
                  ? Math.round((Number(stats.marketing?.roas) / 2.5) * 100)
                  : 0}%
              </h3>
           </div>
           <div className={`p-4 rounded-2xl ${stats.alerts.badRoas ? 'bg-rose-500' : 'bg-green-500'}`}>
              {stats.alerts.badRoas ? <AlertTriangle size={24} /> : <TrendingUp size={24} />}
           </div>
        </div>
      </div>
    </div>
  );
};

/* ─── SHARED COMPONENTS ─── */

const QuickStat = ({ label, value, sub, highlight }: any) => (
  <div className={`p-4 rounded-[1.5rem] border transition-all duration-300 ${highlight ? 'bg-rose-600 border-rose-500 text-white scale-105 shadow-xl animate-pulse' : 'bg-white border-gray-100 text-gray-900 shadow-sm hover:shadow-md'}`}>
    <p className={`text-[8px] font-black uppercase tracking-widest mb-1 ${highlight ? 'text-rose-100' : 'text-gray-400'}`}>{label}</p>
    <h3 className="text-sm font-black tracking-tight truncate">{value}</h3>
    {sub && <p className="text-[10px] font-bold text-emerald-500 mt-1">{sub} ↑</p>}
  </div>
);

const TabButton = ({ active, onClick, icon, label }: any) => (
  <button onClick={onClick} className={`flex items-center gap-2 px-6 py-3 rounded-[1.2rem] transition-all text-sm font-black ${active ? 'bg-white text-gray-900 shadow-sm' : 'text-gray-400 hover:text-gray-600'}`}>
    {icon} <span>{label}</span>
  </button>
);

const InputField = ({ label, value, onChange, integer = false }: any) => (
  <div className="space-y-1">
    <label className="text-[10px] font-black text-gray-400 uppercase tracking-widest ml-2">{label}</label>
    <input
      type="number"
      inputMode="decimal"
      min="0"
      step={integer ? '1' : '0.01'}
      value={value}
      onChange={(e) => onChange(e.target.value)}
      className="w-full bg-gray-50 border border-gray-100 rounded-2xl p-4 text-sm font-bold focus:ring-2 focus:ring-green-500/20 focus:border-green-600 outline-none transition-all"
    />
  </div>
);

const LoadingScreen = () => (
  <div className="min-h-[400px] flex flex-col items-center justify-center">
    <Loader2 className="h-10 w-10 text-green-600 animate-spin" />
    <p className="text-gray-500 font-bold mt-4 tracking-tighter">Initialisation du Mission Control...</p>
  </div>
);

const ErrorScreen = ({ refetch }: any) => (
  <div className="min-h-[400px] flex flex-col items-center justify-center text-center">
    <AlertCircle className="h-12 w-12 text-red-500 mb-4" />
    <h2 className="text-xl font-black text-gray-900">Échec de la connexion</h2>
    <p className="text-gray-500 text-sm mb-6">Impossible de synchroniser le dashboard en temps réel.</p>
    <button onClick={() => refetch()} className="px-8 py-4 bg-gray-900 text-white rounded-2xl font-black">RÉESSAYER</button>
  </div>
);

export default UnifiedDashboard;
