import React, { useState } from 'react';
import {
  Loader2, AlertCircle, TrendingUp, MousePointer2, Target, BarChart3, 
  AlertTriangle, PlusCircle, Save
} from 'lucide-react';
import { useGetAdminStatsQuery, useUpsertMarketingDataMutation } from '../../state/apiService';
import type { AdminStats } from '../../types';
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
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4 xl:grid-cols-4">
        <QuickStat label="CA aujourd’hui" value={`${stats.revenueToday.toLocaleString('fr-TN')} DT`} />
        <QuickStat label="Visiteurs (jour)" value={stats.visitorsToday} />
        <QuickStat label="CA semaine" value={`${stats.revenueWeek.toLocaleString('fr-TN')} DT`} />
        <QuickStat label="Commandes (jour)" value={stats.totalOrdersToday} />
        <QuickStat label="Panier moyen" value={`${stats.avgOrderValue.toFixed(1)} DT`} />
        <QuickStat label="Conversion" value={`${stats.conversionRate.toFixed(2)} %`} />
        <QuickStat label="Nouveaux clients" value={stats.newCustomers} />
        <QuickStat label="LTV moyenne" value={`${stats.ltv.toFixed(0)} DT`} />
      </div>

      {/* 2. ALERTES AUTOMATIQUES */}
      <AnimatePresence>
        {(stats.alerts.badRoas || stats.alerts.highAbandonment || stats.alerts.highPendingOrders) && (
          <motion.div initial={{ opacity: 0, y: -20 }} animate={{ opacity: 1, y: 0 }} className="flex flex-col gap-3">
            {stats.alerts.badRoas && (
              <div className="bg-rose-50 border border-rose-200 p-4 rounded-[14px] flex items-center gap-4 text-rose-800">
                <AlertTriangle className="shrink-0" />
                <p className="text-sm font-semibold uppercase tracking-tight">Alerte ROAS : la rentabilité publicitaire est sous le seuil de 2,5.</p>
              </div>
            )}
            {stats.alerts.highPendingOrders && (
              <div className="bg-amber-50 border border-amber-200 p-4 rounded-[14px] flex items-center gap-4 text-amber-800">
                <AlertCircle className="shrink-0" />
                <p className="text-sm font-semibold uppercase tracking-tight">
                  {stats.pendingOrdersCount} commandes attendent une confirmation (plus de la moitié du total).
                </p>
              </div>
            )}
            {stats.alerts.highAbandonment && (
              <div className="bg-amber-50 border border-amber-200 p-4 rounded-[14px] flex items-center gap-4 text-amber-800">
                <AlertCircle className="shrink-0" />
                <p className="text-sm font-semibold uppercase tracking-tight">
                  Plusieurs paniers en cours n’ont pas bougé depuis 24 h : ils peuvent être relancés.
                </p>
              </div>
            )}
          </motion.div>
        )}
      </AnimatePresence>

      {/* 3. NAVIGATION PAR ONGLETS */}
      <div className="flex w-fit flex-wrap gap-1 rounded-[14px] bg-ink-100 p-1.5">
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
const PerformanceTab: React.FC<{ stats: AdminStats }> = ({ stats }) => (
  <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
     <div className="lg:col-span-2 bg-white p-8 rounded-[14px] border border-ink-100 shadow-sm min-h-[500px] flex flex-col">
        <h2 className="text-xl font-semibold text-ink-950 mb-8">Performance des Ventes</h2>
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
          <div className="flex-1 flex flex-col items-center justify-center border-2 border-dashed border-ink-100 rounded-[14px]">
            <BarChart3 className="text-gray-100 h-16 w-16 mb-4" />
            <p className="text-ink-400 font-semibold uppercase tracking-widest text-xs">Aucune donnée de vente pour cette période</p>
          </div>
        )}
     </div>
     <div className="space-y-6">
        <div className="bg-gray-900 text-white p-8 rounded-[14px] shadow-xl">
           <h3 className="text-lg font-semibold mb-4">Répartition Catégories</h3>
           <div className="space-y-4">
              {(stats.categoryDistribution || []).map((cat, idx: number) => (
                <div key={idx} className="space-y-1">
                  <div className="flex justify-between text-xs font-bold text-ink-400">
                    <span>{cat.name}</span>
                    <span>{cat.value} DT</span>
                  </div>
                  <div className="h-2 bg-white/10 rounded-full overflow-hidden">
                    <div className="h-full bg-gray-900" style={{ width: `${stats.totalRevenue > 0 ? Math.min(100, Math.round((Number(cat.value) / stats.totalRevenue) * 100)) : 0}%` }}></div>
                  </div>
                </div>
              ))}
           </div>
           {(!stats.categoryDistribution || stats.categoryDistribution.length === 0) && (
             <p className="text-xs font-bold text-ink-500">Aucune vente sur la période : rien à répartir.</p>
           )}
        </div>
        <div className="bg-white p-8 rounded-[14px] border border-ink-100 shadow-sm flex flex-col items-center">
            <h3 className="text-lg font-semibold text-ink-950 mb-4">Valeur Vie Client (LTV)</h3>
            <div className="text-5xl font-semibold text-ink-950">{stats.ltv.toFixed(1)} DT</div>
            <p className="text-xs font-bold text-ink-400 mt-2 text-center uppercase tracking-widest">Revenu moyen généré par client sur toute sa durée de vie</p>
        </div>
     </div>
  </div>
);

/* ─── MOVEMENT TAB ───
 * P2-1 : cet onglet affichait deux listes que l'API ne renvoyait jamais
 * (« Zéro panier abandonné récent » en permanence) et un « comportement
 * indécis » qui n'avait aucune source de données. Il présente désormais les
 * paniers réellement en cours (table `carts`) et les commandes à confirmer.
 */
const MovementTab: React.FC<{ stats: AdminStats }> = ({ stats }) => {
  const openCarts = stats.openCarts || [];
  const staleThreshold = Date.now() - 24 * 3600 * 1000;
  return (
  <div className="grid grid-cols-1 lg:grid-cols-2 gap-8">
    {/* Paniers en cours */}
    <div className="bg-white p-8 rounded-[14px] border border-ink-100 shadow-sm">
      <div className="flex justify-between items-center mb-8">
        <h2 className="text-xl font-semibold text-ink-950">Paniers en cours</h2>
        <span className="px-3 py-1 bg-amber-50 text-amber-700 text-[10px] font-semibold uppercase rounded-lg">Relance possible</span>
      </div>
      <div className="space-y-4">
        {openCarts.map((cart) => {
          const updated = new Date(cart.updatedAt);
          const stale = Number.isFinite(updated.getTime()) && updated.getTime() < staleThreshold;
          return (
            <div key={cart.id} className="p-4 bg-ink-50 rounded-[14px] flex justify-between items-center group hover:bg-ink-100 transition-colors">
              <div className="flex items-center gap-4">
                <div className="w-10 h-10 rounded-full bg-white flex items-center justify-center font-semibold text-ink-400">
                  {cart.user?.firstName?.[0] || '?'}
                </div>
                <div>
                  <p className="text-sm font-bold text-ink-950">
                    {cart.user ? `${cart.user.firstName} ${cart.user.lastName}`.trim() : 'Compte supprimé'}
                  </p>
                  <p className="text-[10px] text-ink-400 font-bold uppercase">
                    {cart.user?.phone || cart.user?.email || 'Pas de contact'}
                  </p>
                </div>
              </div>
              <div className="text-right">
                <p className="text-sm font-semibold text-ink-950">{cart.total.toFixed(1)} DT</p>
                <p className={`text-[10px] font-bold ${stale ? 'text-amber-700' : 'text-ink-400'}`}>
                  {cart.itemCount} article{cart.itemCount > 1 ? 's' : ''} ·{' '}
                  {Number.isFinite(updated.getTime())
                    ? `${updated.toLocaleDateString('fr-TN')} ${updated.toLocaleTimeString('fr-TN', { hour: '2-digit', minute: '2-digit' })}`
                    : 'date inconnue'}
                </p>
              </div>
            </div>
          );
        })}
        {openCarts.length === 0 && (
          <p className="text-center text-ink-400 py-10 font-bold">Aucun panier en cours.</p>
        )}
      </div>
      <p className="mt-6 text-xs text-ink-400">
        Un panier est listé dès qu’il contient au moins un article. Les paniers sans
        mouvement depuis 24 h apparaissent en ambre.
      </p>
    </div>

    {/* Commandes à confirmer */}
    <div className="bg-white p-8 rounded-[14px] border border-ink-100 shadow-sm transition-all">
      <div className="flex justify-between items-center mb-8">
        <h2 className="text-xl font-semibold text-ink-950">Commandes à confirmer</h2>
        <span className="px-3 py-1 bg-ink-100 text-ink-700 text-[10px] font-semibold uppercase rounded-lg">Statut « en attente »</span>
      </div>
      <div className="space-y-4">
        {(stats.recentOrders || [])
          .filter((order) => order.status === 'pending')
          .slice(0, 10)
          .map((order) => (
            <div key={order.id} className="p-4 border border-ink-100 rounded-[14px] flex justify-between items-center">
              <div>
                <p className="text-sm font-bold text-ink-950">Commande {(order.id || '').slice(0, 8).toUpperCase()}</p>
                <p className="text-xs text-ink-500">
                  {new Date(order.createdAt).toLocaleDateString('fr-TN')}
                </p>
              </div>
              <p className="text-sm font-semibold text-ink-950">{Number(order.total).toFixed(1)} DT</p>
            </div>
          ))}
        <p className="text-center text-ink-400 py-6 font-bold">
          {stats.pendingOrdersCount || 0} commande{stats.pendingOrdersCount > 1 ? 's' : ''} en attente au total.
        </p>
      </div>
      <p className="mt-6 text-xs text-ink-400">
        Ces commandes sont enregistrées mais pas encore confirmées : elles apparaissent
        ici tant que leur statut n’a pas changé.
      </p>
    </div>
  </div>
  );
};

/**
 * Le contrat `AdminStats.marketing` ne déclare que les indicateurs calculés
 * (ROAS, CPM…). Le formulaire, lui, édite les valeurs brutes saisies par
 * l'admin (impressions, clics, commandes, revenu) : elles peuvent arriver
 * sans être déclarées. On les lit sans casser le typage.
 */
const marketingInput = (stats: AdminStats, key: string): number | undefined => {
  const raw = (stats.marketing as Record<string, unknown> | undefined)?.[key];
  const parsed = Number(raw);
  return raw === undefined || raw === null || Number.isNaN(parsed) ? undefined : parsed;
};

/* ─── MARKETING TAB (META ADS) ─── */
const MarketingTab: React.FC<{ stats: AdminStats }> = ({ stats }) => {
  const [upsertMarketing, { isLoading: isSaving }] = useUpsertMarketingDataMutation();
  // Les champs sont gardés en texte : vider un champ ne doit jamais produire NaN.
  const [formData, setFormData] = useState({
    spend: String(stats.marketing?.spend ?? 0),
    impressions: String(marketingInput(stats, 'impressions') ?? 0),
    clicks: String(marketingInput(stats, 'clicks') ?? 0),
    orders: String(marketingInput(stats, 'orders') ?? 0),
    revenue: String(marketingInput(stats, 'revenue') ?? 0),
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
      const detail = (error as { data?: { message?: string } })?.data?.message;
      toast.error(detail || 'Données non enregistrées : vérifiez les valeurs saisies.');
    }
  };

  // `marketing` peut être absent (aucune saisie) : on ne déréférence jamais undefined.
  type MarketingKey = 'spend' | 'impressions' | 'clicks' | 'orders' | 'revenue' | 'roas' | 'cpm' | 'ctr' | 'cpc' | 'cr' | 'cpa';
  const marketing: Partial<Record<MarketingKey, number>> = (stats.marketing ?? {}) as Partial<Record<MarketingKey, number>>;
  const value = (key: MarketingKey, suffix = '') => {
    const raw = marketing[key];
    return raw === null || raw === undefined || Number.isNaN(Number(raw)) ? '—' : `${Number(raw).toFixed(2)}${suffix}`;
  };
  const meets = (key: MarketingKey, target: number) => Number(marketing[key]) >= target;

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
      <div className="xl:col-span-3 rounded-[14px] border border-amber-200 bg-amber-50 p-4 text-sm font-bold text-amber-800">
        Aucune donnée publicitaire n’est collectée automatiquement : ces chiffres sont saisis à la main.
        Tant qu’aucune saisie n’existe, les indicateurs affichent « — » et le score reste à 0 %.
      </div>
      <div className="bg-white p-8 rounded-[14px] border border-ink-100 shadow-sm h-fit">
        <h2 className="text-xl font-semibold text-ink-950 mb-6 flex items-center gap-2">
          <PlusCircle className="h-4 w-4 text-ink-400" aria-hidden="true" /> Saisie Meta Ads (jour)
        </h2>
        <form onSubmit={handleSubmit} className="space-y-4">
          <InputField label="Dépenses (DT)" value={formData.spend} onChange={(v: string) => setFormData({ ...formData, spend: v })} />
          <InputField integer label="Impressions" value={formData.impressions} onChange={(v: string) => setFormData({ ...formData, impressions: v })} />
          <InputField integer label="Clics" value={formData.clicks} onChange={(v: string) => setFormData({ ...formData, clicks: v })} />
          <InputField integer label="Commandes" value={formData.orders} onChange={(v: string) => setFormData({ ...formData, orders: v })} />
          <InputField label="Revenu (DT)" value={formData.revenue} onChange={(v: string) => setFormData({ ...formData, revenue: v })} />
          <button type="submit" disabled={isSaving} className="w-full bg-gray-900 text-white py-4 rounded-[14px] font-semibold hover:bg-black transition-all flex items-center justify-center gap-2 disabled:opacity-60">
            <Save size={18} /> {isSaving ? 'ENREGISTREMENT…' : 'ENREGISTRER'}
          </button>
          <p className="text-[10px] font-bold text-ink-400 text-center">
            Chiffres relevés dans Meta Ads Manager. Aucune valeur n’est calculée ni estimée ici.
          </p>
        </form>
      </div>

      {/* DASHBOARD META PRO */}
      <div className="xl:col-span-2 bg-white p-8 rounded-[14px] border border-ink-100 shadow-sm relative overflow-hidden">
        <div className="flex justify-between items-center mb-8">
           <h2 className="text-xl font-semibold text-ink-950">Mission Control Meta Ads</h2>
           <span className="text-[10px] font-semibold text-ink-400 bg-ink-50 px-3 py-1 rounded-lg uppercase tracking-widest">Valeurs Cibles Tunisie</span>
        </div>
        
        <div className="grid grid-cols-2 lg:grid-cols-3 gap-6">
          {marketingStats.map((ms, i) => (
            <div key={i} className="p-6 rounded-[14px] border border-ink-100 bg-ink-50/50 block">
               <div className="flex justify-between items-start mb-2">
                  <span className="text-xs font-bold text-ink-400 uppercase tracking-tight">{ms.label}</span>
                  <span className={`text-[9px] font-semibold px-2 py-0.5 rounded-full ${ms.status === 'good' ? 'bg-emerald-50 text-emerald-700' : ms.status === 'bad' ? 'bg-rose-50 text-rose-700' : 'bg-ink-100 text-ink-500'}`}>
                    {ms.target}
                  </span>
               </div>
               <div className="text-2xl font-semibold text-ink-950 italic">{ms.val || '0.00'}</div>
            </div>
          ))}
        </div>

        <div className="mt-8 p-6 bg-gray-900 rounded-[14px] text-white flex items-center justify-between">
           <div>
              <p className="text-[10px] font-semibold text-ink-400 uppercase tracking-widest mb-1">Impact Global (Aujourd'hui)</p>
              <h3 className="text-xl font-semibold">
                Score de Performance : {Number.isFinite(Number(stats.marketing?.roas))
                  ? Math.round((Number(stats.marketing?.roas) / 2.5) * 100)
                  : 0}%
              </h3>
           </div>
           <div className={`p-4 rounded-[14px] ${stats.alerts.badRoas ? 'bg-rose-600' : 'bg-gray-900'}`}>
              {stats.alerts.badRoas ? <AlertTriangle size={24} /> : <TrendingUp size={24} />}
           </div>
        </div>
      </div>
    </div>
  );
};

/* ─── SHARED COMPONENTS ─── */

const QuickStat = ({ label, value }: { label: string; value: React.ReactNode }) => (
  <div className="rounded-[14px] border border-ink-100 bg-white p-4 shadow-sm transition-shadow hover:shadow-md">
    <p className="text-[10px] font-bold uppercase tracking-[0.15em] text-ink-400">{label}</p>
    <p className="mt-1 truncate text-lg font-semibold tracking-tight text-ink-950">{value}</p>
  </div>
);

const TabButton = ({ active, onClick, icon, label }: {
  active: boolean;
  onClick: () => void;
  icon: React.ReactNode;
  label: string;
}) => (
  <button type="button" onClick={onClick} className={`flex items-center gap-2 rounded-[10px] px-4 py-2.5 text-sm font-bold transition-all sm:px-5 ${active ? 'bg-white text-ink-950 shadow-sm' : 'text-ink-500 hover:text-ink-950'}`}>
    {icon} <span>{label}</span>
  </button>
);

const InputField = ({ label, value, onChange, integer = false }: {
  label: string;
  value: string;
  onChange: (value: string) => void;
  integer?: boolean;
}) => (
  <div className="space-y-1">
    <label className="text-[10px] font-semibold text-ink-400 uppercase tracking-widest ml-2">{label}</label>
    <input
      type="number"
      inputMode="decimal"
      min="0"
      step={integer ? '1' : '0.01'}
      value={value}
      onChange={(e) => onChange(e.target.value)}
      className="w-full bg-ink-50 border border-ink-100 rounded-[14px] p-4 text-sm font-bold focus:border-gray-400 focus:ring-4 focus:ring-gray-900/5 outline-none transition-all"
    />
  </div>
);

const LoadingScreen = () => (
  <div className="min-h-[400px] flex flex-col items-center justify-center">
    <Loader2 className="h-10 w-10 animate-spin text-ink-400" />
    <p className="text-ink-500 font-bold mt-4 tracking-tighter">Initialisation du Mission Control...</p>
  </div>
);

const ErrorScreen = ({ refetch }: { refetch: () => void }) => (
  <div className="min-h-[400px] flex flex-col items-center justify-center text-center">
    <AlertCircle className="h-12 w-12 text-rose-500 mb-4" />
    <h2 className="text-xl font-semibold text-ink-950">Échec de la connexion</h2>
    <p className="text-ink-500 text-sm mb-6">Impossible de synchroniser le dashboard en temps réel.</p>
    <button type="button" onClick={() => refetch()} className="rounded-[10px] bg-gray-900 px-6 py-3 text-sm font-bold text-white transition-colors hover:bg-black">RÉESSAYER</button>
  </div>
);

export default UnifiedDashboard;
