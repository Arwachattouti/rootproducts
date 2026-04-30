import { Request, Response } from 'express';
import VisitModel from '../models/VisitModel';
import OrderModel from '../models/OrderModel';
import UserModel from '../models/UserModel';
import ProductModel, { IProduct } from '../models/ProductModel';
import mongoose from 'mongoose';

/**
 * @desc    Get analytics summary (visits, sessions, orders, conversion rate)
 * @route   GET /api/analytics/summary
 * @access  Private (Admin)
 */
export const getAnalyticsSummary = async (req: Request, res: Response) => {
    try {
        // Obtenir la période si spécifiée (par défaut: 30 jours)
        const days = parseInt(req.query.days as string) || 30;
        const startDate = new Date();
        startDate.setDate(startDate.getDate() - days);

        // Visites totales et pages vues
        const periodFilter = { timestamp: { $gte: startDate } };
        
        const totalPageViews = await VisitModel.countDocuments(periodFilter);
        const uniqueVisitorsArray = await VisitModel.distinct('visitorId', periodFilter);
        const uniqueVisitors = uniqueVisitorsArray.length;

        // Total Commandes
        const totalOrders = await OrderModel.countDocuments({ createdAt: { $gte: startDate } });
        
        // Utilisateurs enregistrés pendant la période
        const newUsers = await UserModel.countDocuments({ role: 'customer', createdAt: { $gte: startDate } });

        // Taux de conversion : (Commandes / Visiteurs uniques) * 100
        const conversionRate = uniqueVisitors > 0 ? ((totalOrders / uniqueVisitors) * 100).toFixed(2) : '0.00';

        // Revenu total généré (Paid only)
        const revenueAggregate = await OrderModel.aggregate([
            { $match: { createdAt: { $gte: startDate }, isPaid: true } },
            { $group: { _id: null, totalRevenue: { $sum: '$total' } } }
        ]);
        const totalRevenue = revenueAggregate.length > 0 ? revenueAggregate[0].totalRevenue : 0;

        // Group visites et revenus par jour pour graphique combiné
        const statsByDay = await VisitModel.aggregate([
            { $match: periodFilter },
            { 
               $group: { 
                   _id: { $dateToString: { format: "%Y-%m-%d", date: "$timestamp" } },
                   views: { $sum: 1 },
                   uniqueVisitors: { $addToSet: "$visitorId" }
               } 
            },
            { $sort: { _id: 1 } }
        ]);

        const revenueByDay = await OrderModel.aggregate([
            { $match: { createdAt: { $gte: startDate }, isPaid: true } },
            { 
                $group: { 
                    _id: { $dateToString: { format: "%Y-%m-%d", date: "$createdAt" } },
                    revenue: { $sum: "$total" },
                    orders: { $sum: 1 }
                } 
            },
            { $sort: { _id: 1 } }
        ]);

        // Fusionner les données par jour
        const combinedGraph = statsByDay.map(day => {
            const revDay = revenueByDay.find(r => r._id === day._id);
            return {
                date: day._id,
                views: day.views,
                visitors: day.uniqueVisitors.length,
                revenue: revDay ? revDay.revenue : 0,
                orders: revDay ? revDay.orders : 0
            };
        });

        // Top Produits les plus vendus
        const topProducts = await OrderModel.aggregate([
            { $match: { createdAt: { $gte: startDate } } },
            { $unwind: "$items" },
            { 
                $group: { 
                    _id: "$items.product", 
                    name: { $first: "$items.name" },
                    image: { $first: "$items.image" },
                    totalQty: { $sum: "$items.quantity" },
                    totalRevenue: { $sum: { $multiply: ["$items.price", "$items.quantity"] } }
                } 
            },
            { $sort: { totalQty: -1 } },
            { $limit: 5 }
        ]);

        // Alertes de Stock (Produits avec stock global < 10 ou variations < 5)
        const products = await ProductModel.find({}, 'name variations countInStock images');
        const inventoryAlerts = (products as unknown as IProduct[]).filter((p: IProduct) => {
            const lowGlobal = p.countInStock !== undefined && p.countInStock < 10 && (!p.variations || p.variations.length === 0);
            const lowVariation = p.variations?.some((v: any) => v.countInStock < 5);
            return lowGlobal || lowVariation;
        }).map((p: IProduct) => ({
            id: p._id,
            name: p.name,
            image: p.images?.[0] || '',
            stock: p.countInStock || 0,
            variations: p.variations?.map((v: any) => ({ weight: v.weight, stock: v.countInStock }))
        })).slice(0, 5);

        res.status(200).json({
            summary: {
                totalPageViews,
                uniqueVisitors,
                totalOrders,
                newUsers,
                conversionRate: parseFloat(conversionRate),
                totalRevenue,
                avgOrderValue: totalOrders > 0 ? (totalRevenue / totalOrders) : 0
            },
            visitsGraph: combinedGraph,
            topProducts,
            inventoryAlerts
        });
    } catch (error) {
        console.error("Erreur Analytics Summary:", error);
        res.status(500).json({ message: 'Erreur lors du calcul des statistiques.' });
    }
};

/**
 * @desc    Get real-time visitors (active in last 15 min)
 * @route   GET /api/analytics/realtime
 * @access  Private (Admin)
 */
export const getRealTimeVisitors = async (req: Request, res: Response) => {
    try {
        const fifteenMinutesAgo = new Date(Date.now() - 15 * 60 * 1000);
        
        const activeVisitors = await VisitModel.aggregate([
            { $match: { timestamp: { $gte: fifteenMinutesAgo } } },
            { $sort: { timestamp: 1 } }, // Trier chronologiquement pour parcours exact
            { $group: {
                _id: "$visitorId",
                userId: { $last: "$user" },
                paths: { $push: { path: "$path", timestamp: "$timestamp" } },
                lastSeen: { $last: "$timestamp" }
            }},
            // Lookup the user Profile if it exists
            {
                $lookup: {
                    from: 'users',
                    localField: 'userId',
                    foreignField: '_id',
                    as: 'userProfile'
                }
            },
            {
                $unwind: {
                    path: "$userProfile",
                    preserveNullAndEmptyArrays: true
                }
            },
            {
                $project: {
                    visitorId: "$_id",
                    lastSeen: 1,
                    paths: 1,
                    user: {
                       $cond: {
                          if: { $ifNull: ["$userProfile", false] },
                          then: { 
                             firstName: "$userProfile.firstName",
                             lastName: "$userProfile.lastName", 
                             email: "$userProfile.email" 
                          },
                          else: null
                       }
                    },
                    _id: 0
                }
            },
            { $sort: { lastSeen: -1 } }
        ]);

        // Compter les pages actives actuelles (dernière page vue de chaque visiteur actif)
        const currentPagesCount: { [key: string]: number } = {};
        activeVisitors.forEach(visitor => {
            if (visitor.paths.length > 0) {
                const lastPath = visitor.paths[visitor.paths.length - 1].path;
                currentPagesCount[lastPath] = (currentPagesCount[lastPath] || 0) + 1;
            }
        });

        const activePages = Object.entries(currentPagesCount)
            .map(([path, count]) => ({ path, count }))
            .sort((a, b) => b.count - a.count);

        res.status(200).json({
            activeCount: activeVisitors.length,
            activePages: activePages,
            activeProfiles: activeVisitors
        });
    } catch (error) {
        console.error("Erreur Realtime Visitors:", error);
        res.status(500).json({ message: 'Erreur temps réel.' });
    }
};

/**
 * @desc    Get top visited pages
 * @route   GET /api/analytics/pages
 * @access  Private (Admin)
 */
export const getTopPages = async (req: Request, res: Response) => {
    try {
        const days = parseInt(req.query.days as string) || 30;
        const startDate = new Date();
        startDate.setDate(startDate.getDate() - days);

        const topPages = await VisitModel.aggregate([
            { $match: { timestamp: { $gte: startDate } } },
            { $group: { _id: "$path", views: { $sum: 1 } } },
            { $sort: { views: -1 } },
            { $limit: 15 },
            { $project: { path: "$_id", views: 1, _id: 0 } }
        ]);

        res.status(200).json(topPages);
    } catch (error) {
        console.error("Erreur Top Pages:", error);
        res.status(500).json({ message: 'Erreur pages vues.' });
    }
};
