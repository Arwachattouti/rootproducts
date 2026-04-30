import React, { useState } from 'react';
import { 
  Users, Eye, TrendingUp, ShoppingBag, 
  Map, ArrowUpRight, DollarSign, Package, 
  AlertTriangle, MousePointer2, Calendar, ChevronRight
} from 'lucide-react';
import { 
  BarChart, Bar, XAxis, YAxis, CartesianGrid, 
  Tooltip, ResponsiveContainer, AreaChart, Area,
  ComposedChart, Line
} from 'recharts';
import { 
  useGetAnalyticsSummaryQuery, 
  useGetRealTimeVisitorsQuery, 
  useGetTopPagesQuery 
} from '../../state/apiService';
import { motion } from 'framer-motion';
import { useSelector } from 'react-redux';
import { selectUser } from '../../state/slices/userSlice';

const AdminAnalytics = () => {
    const [days, setDays] = useState(30);
    const authState = useSelector(selectUser);
    const isAdmin = authState.isAuthenticated && authState.user?.role === 'admin';

    // Queries
    const { data: summaryData, isLoading: summaryLoading } = useGetAnalyticsSummaryQuery(days, {
      skip: !isAdmin,
      pollingInterval: 30000 
    });
    const { data: realtimeData } = useGetRealTimeVisitorsQuery(undefined, {
      skip: !isAdmin,
      pollingInterval: 10000 
    });
    const { data: topPagesData, isLoading: topPagesLoading } = useGetTopPagesQuery(days, {
      skip: !isAdmin,
      pollingInterval: 30000
    });

    const StatCard = ({ title, value, icon: Icon, trend, colorClass, subValue }: any) => (
      <motion.div 
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
        className="bg-white p-6 rounded-[2rem] shadow-sm border border-gray-100 relative overflow-hidden group hover:shadow-xl transition-all duration-500"
      >
        <div className={`absolute -right-6 -top-6 w-24 h-24 rounded-full opacity-5 transition-transform group-hover:scale-150 ${colorClass}`} />
        
        <div className="flex justify-between items-start relative z-10">
          <div>
            <p className="text-[10px] font-black text-gray-400 uppercase tracking-[0.2em] mb-2">{title}</p>
            <h3 className="text-3xl font-black text-gray-900 tracking-tighter">{value}</h3>
            {subValue && <p className="text-xs font-bold text-gray-500 mt-1">{subValue}</p>}
          </div>
          <div className={`p-4 rounded-2xl ${colorClass} bg-opacity-10`}>
            <Icon className={`w-6 h-6 ${colorClass.replace('bg-', 'text-')}`} />
          </div>
        </div>
      </motion.div>
    );

    if (summaryLoading) {
        return (
            <div className="min-h-[600px] flex flex-col items-center justify-center">
                <div className="w-16 h-16 border-4 border-green-100 border-t-green-600 rounded-full animate-spin mb-4" />
                <p className="text-gray-400 font-black uppercase tracking-widest text-xs">Analyse du Big Data en cours...</p>
            </div>
        );
    }

    return (
      <div className="space-y-8 pb-12">
        {/* Header */}
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-6">
          <div>
            <div className="flex items-center gap-2 mb-1">
                <div className="w-2 h-2 bg-green-500 rounded-full animate-ping" />
                <span className="text-[10px] font-black text-green-600 uppercase tracking-widest">Live Performance Matrix</span>
            </div>
            <h1 className="text-3xl lg:text-4xl font-black text-gray-900 tracking-tight italic">Analytics Pro</h1>
          </div>
          
          <div className="flex items-center gap-2 bg-gray-100 p-1.5 rounded-2xl w-fit">
            {[7, 30, 90].map((d) => (
              <button
                key={d}
                onClick={() => setDays(d)}
                className={`px-6 py-2.5 rounded-xl text-xs font-black uppercase tracking-widest transition-all ${
                  days === d 
                    ? 'bg-white text-gray-900 shadow-sm' 
                    : 'text-gray-400 hover:text-gray-600'
                }`}
              >
                {d} Jours
              </button>
            ))}
          </div>
        </div>

        {/* 1. KEY METRICS GRID */}
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
            <StatCard 
                title="Chiffre d'Affaires" 
                value={`${summaryData?.summary.totalRevenue.toLocaleString()} DT`} 
                subValue={`${summaryData?.summary.totalOrders} commandes`}
                icon={DollarSign} 
                colorClass="bg-emerald-500" 
            />
            <StatCard 
                title="Visiteurs Uniques" 
                value={summaryData?.summary.uniqueVisitors || 0} 
                subValue={`${summaryData?.summary.totalPageViews} pages vues`}
                icon={Users} 
                colorClass="bg-blue-500" 
            />
            <StatCard 
                title="Panier Moyen (AOV)" 
                value={`${summaryData?.summary.avgOrderValue?.toFixed(1) || 0} DT`} 
                subValue="Par commande payée"
                icon={ShoppingBag} 
                colorClass="bg-orange-500" 
            />
            <StatCard 
                title="Taux de Conversion" 
                value={`${summaryData?.summary.conversionRate || 0}%`} 
                subValue="Visiteur -> Acheteur"
                icon={ArrowUpRight} 
                colorClass="bg-purple-500" 
            />
        </div>

        {/* 2. MAIN CHARTS */}
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
            {/* Progression Chart */}
            <div className="lg:col-span-2 bg-white p-8 rounded-[2.5rem] border border-gray-100 shadow-sm min-h-[500px] flex flex-col">
                <div className="flex justify-between items-center mb-8">
                    <h3 className="text-xl font-black text-gray-900 flex items-center gap-3">
                        <TrendingUp className="text-green-500" /> Flux d'Activité & Revenus
                    </h3>
                    <div className="flex gap-4">
                        <div className="flex items-center gap-1.5">
                            <div className="w-3 h-3 rounded-full bg-blue-500" />
                            <span className="text-[10px] font-bold text-gray-400 uppercase">Visiteurs</span>
                        </div>
                        <div className="flex items-center gap-1.5">
                            <div className="w-3 h-3 rounded-full bg-emerald-500" />
                            <span className="text-[10px] font-bold text-gray-400 uppercase">Revenus</span>
                        </div>
                    </div>
                </div>
                
                <div className="flex-1 w-full">
                    <ResponsiveContainer width="100%" height="100%">
                        <ComposedChart data={summaryData?.visitsGraph || []}>
                            <defs>
                                <linearGradient id="colorRev" x1="0" y1="0" x2="0" y2="1">
                                    <stop offset="5%" stopColor="#10b981" stopOpacity={0.3}/>
                                    <stop offset="95%" stopColor="#10b981" stopOpacity={0}/>
                                </linearGradient>
                            </defs>
                            <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#f3f4f6" />
                            <XAxis 
                                dataKey="date" 
                                axisLine={false} 
                                tickLine={false} 
                                tick={{fontSize: 10, fontWeight: 'bold', fill: '#9ca3af'}} 
                                tickFormatter={(str) => str.split('-').slice(1).reverse().join('/')}
                            />
                            <YAxis yAxisId="left" axisLine={false} tickLine={false} tick={{fontSize: 10, fill: '#9ca3af'}} />
                            <YAxis yAxisId="right" orientation="right" axisLine={false} tickLine={false} tick={{fontSize: 10, fill: '#9ca3af'}} />
                            <Tooltip 
                                contentStyle={{ borderRadius: '20px', border: 'none', boxShadow: '0 20px 25px -5px rgb(0 0 0 / 0.1)', padding: '20px' }}
                                itemStyle={{ fontWeight: 'black', fontSize: '12px' }}
                            />
                            <Area yAxisId="right" type="monotone" dataKey="revenue" name="Revenu (DT)" stroke="#10b981" strokeWidth={4} fillOpacity={1} fill="url(#colorRev)" />
                            <Line yAxisId="left" type="monotone" dataKey="visitors" name="Visiteurs" stroke="#3b82f6" strokeWidth={4} dot={{ r: 4, fill: '#3b82f6', strokeWidth: 2, stroke: '#fff' }} />
                        </ComposedChart>
                    </ResponsiveContainer>
                </div>
            </div>

            {/* Top Pages List */}
            <div className="bg-white p-8 rounded-[2.5rem] border border-gray-100 shadow-sm flex flex-col">
                <h3 className="text-xl font-black text-gray-900 mb-8 flex items-center gap-3">
                    <MousePointer2 className="text-blue-500" /> Pages les plus vues
                </h3>
                <div className="space-y-4 flex-1 overflow-auto pr-2 custom-scrollbar">
                    {topPagesData?.map((page: any, index: number) => (
                        <div key={index} className="flex items-center justify-between group p-3 hover:bg-gray-50 rounded-2xl transition-all border border-transparent hover:border-gray-100">
                            <div className="flex items-center gap-4 overflow-hidden">
                                <span className={`w-8 h-8 flex-shrink-0 flex items-center justify-center rounded-xl text-xs font-black ${index < 3 ? 'bg-gray-900 text-white shadow-lg' : 'bg-gray-100 text-gray-400'}`}>
                                    {index + 1}
                                </span>
                                <div className="truncate min-w-0">
                                    <p className="text-sm font-bold text-gray-900 truncate" title={page.path}>
                                        {page.path === '/' ? '/ (Accueil)' : page.path}
                                    </p>
                                </div>
                            </div>
                            <div className="text-right flex-shrink-0 ml-4">
                                <span className="font-black text-gray-900 block text-sm">{page.views}</span>
                                <span className="text-[8px] font-black text-gray-400 uppercase tracking-widest">Vues</span>
                            </div>
                        </div>
                    ))}
                </div>
            </div>
        </div>

        {/* 3. INVENTORY & TOP PRODUCTS */}
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-8">
            {/* Top Selling Products */}
            <div className="bg-white p-8 rounded-[2.5rem] border border-gray-100 shadow-sm">
                <h3 className="text-xl font-black text-gray-900 mb-8 flex items-center gap-3">
                    <ShoppingBag className="text-orange-500" /> Top Produits vendus
                </h3>
                <div className="space-y-6">
                    {summaryData?.topProducts?.map((prod: any, idx: number) => (
                        <div key={idx} className="flex items-center gap-4">
                            <img src={prod.image} className="w-16 h-16 rounded-2xl object-cover border border-gray-100" />
                            <div className="flex-1 min-w-0">
                                <h4 className="text-sm font-black text-gray-900 truncate">{prod.name}</h4>
                                <p className="text-[10px] font-bold text-gray-400 uppercase tracking-widest">{prod.totalQty} unités vendues</p>
                            </div>
                            <div className="text-right">
                                <p className="text-sm font-black text-emerald-600">{prod.totalRevenue.toFixed(1)} DT</p>
                                <div className="h-1.5 w-24 bg-gray-100 rounded-full mt-1 overflow-hidden">
                                    <div 
                                        className="h-full bg-emerald-500 rounded-full" 
                                        style={{ width: `${(prod.totalRevenue / summaryData.summary.totalRevenue * 100) || 0}%` }}
                                    />
                                </div>
                            </div>
                        </div>
                    ))}
                    {(!summaryData?.topProducts || summaryData.topProducts.length === 0) && (
                        <div className="text-center py-10 text-gray-400 font-bold uppercase text-xs tracking-widest">Aucune vente enregistrée</div>
                    )}
                </div>
            </div>

            {/* Inventory Alerts */}
            <div className="bg-[#111827] p-8 rounded-[2.5rem] text-white shadow-2xl relative overflow-hidden">
                <div className="absolute top-0 right-0 w-64 h-64 bg-rose-500/10 rounded-full -mr-32 -mt-32 blur-3xl" />
                <h3 className="text-xl font-black mb-8 flex items-center gap-3">
                    <AlertTriangle className="text-rose-500" /> Alertes Logistiques
                </h3>
                <div className="space-y-4">
                    {summaryData?.inventoryAlerts?.map((alert: any, idx: number) => (
                        <div key={idx} className="p-4 bg-white/5 border border-white/10 rounded-2xl flex items-center justify-between hover:bg-white/10 transition-all group">
                            <div className="flex items-center gap-4">
                                <img src={alert.image} className="w-12 h-12 rounded-xl object-cover" />
                                <div>
                                    <p className="text-sm font-bold truncate max-w-[150px]">{alert.name}</p>
                                    <div className="flex flex-wrap gap-1 mt-1">
                                        {alert.variations?.map((v: any, i: number) => (
                                            <span key={i} className={`text-[8px] font-black px-1.5 py-0.5 rounded-md ${v.stock < 5 ? 'bg-rose-500/20 text-rose-300' : 'bg-white/10 text-gray-400'}`}>
                                                {v.weight}: {v.stock}
                                            </span>
                                        ))}
                                        {!alert.variations?.length && <span className="text-xs font-black text-rose-400">{alert.stock} en stock</span>}
                                    </div>
                                </div>
                            </div>
                            <button className="p-2 bg-white/10 rounded-xl opacity-0 group-hover:opacity-100 transition-opacity">
                                <ChevronRight size={18} />
                            </button>
                        </div>
                    ))}
                    {(!summaryData?.inventoryAlerts || summaryData.inventoryAlerts.length === 0) && (
                        <div className="text-center py-10 text-gray-500 font-bold uppercase text-xs tracking-widest">Stock optimal partout</div>
                    )}
                </div>
            </div>
        </div>

        {/* 4. REALTIME MONITORING */}
        <div className="bg-white p-8 rounded-[2.5rem] border border-gray-100 shadow-sm">
            <div className="flex flex-col md:flex-row md:items-center justify-between mb-8 gap-4">
                <div>
                    <h3 className="text-xl font-black text-gray-900 flex items-center gap-3">
                        <Activity className="text-emerald-500 animate-pulse" /> Surveillance en temps réel
                    </h3>
                    <p className="text-xs font-bold text-gray-400 uppercase tracking-widest mt-1">15 dernières minutes</p>
                </div>
                <div className="bg-emerald-50 px-6 py-3 rounded-2xl flex items-center gap-3">
                    <span className="text-3xl font-black text-emerald-600">{realtimeData?.activeCount || 0}</span>
                    <span className="text-[10px] font-black text-emerald-800 uppercase tracking-widest leading-none">Visiteurs<br/>actifs</span>
                </div>
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-2 gap-8">
                {/* Active Pages */}
                <div className="space-y-3">
                    <p className="text-[10px] font-black text-gray-400 uppercase tracking-widest mb-4">Pages Actuellement Consultées</p>
                    {realtimeData?.activePages?.map((page: any, idx: number) => (
                        <div key={idx} className="flex justify-between items-center p-3 bg-gray-50 rounded-xl">
                            <span className="text-sm font-bold text-gray-700 truncate max-w-[250px]">{page.path}</span>
                            <span className="bg-white px-3 py-1 rounded-lg text-xs font-black shadow-sm">{page.count}</span>
                        </div>
                    ))}
                    {!realtimeData?.activePages?.length && <p className="text-sm text-gray-400 italic">Aucune activité...</p>}
                </div>

                {/* Realtime User Journey (Simulated detail from profiles) */}
                <div className="space-y-3">
                    <p className="text-[10px] font-black text-gray-400 uppercase tracking-widest mb-4">Derniers Parcours Clients</p>
                    {realtimeData?.activeProfiles?.slice(0, 5).map((profile: any, idx: number) => (
                        <div key={idx} className="p-3 border border-gray-100 rounded-xl flex items-center justify-between">
                            <div className="flex items-center gap-3">
                                <div className="w-8 h-8 rounded-lg bg-gray-900 flex items-center justify-center text-white text-[10px] font-black">
                                    {profile.user ? profile.user.firstName[0] : 'V'}
                                </div>
                                <div>
                                    <p className="text-xs font-bold text-gray-900">{profile.user ? `${profile.user.firstName} ${profile.user.lastName}` : `Visiteur #${profile.visitorId.slice(-4)}`}</p>
                                    <p className="text-[8px] text-gray-400 uppercase font-black">{profile.paths.length} pages vues</p>
                                </div>
                            </div>
                            <div className="flex gap-1">
                                {profile.paths.slice(-3).map((p: any, i: number) => (
                                    <div key={i} className="w-1.5 h-1.5 rounded-full bg-green-500" title={p.path} />
                                ))}
                            </div>
                        </div>
                    ))}
                </div>
            </div>
        </div>
      </div>
    );
};

const Activity = ({ className }: any) => (
    <svg className={className} width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round">
        <polyline points="22 12 18 12 15 21 9 3 6 12 2 12"></polyline>
    </svg>
);

export default AdminAnalytics;

