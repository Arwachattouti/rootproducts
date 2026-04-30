import { Request, Response } from 'express';
import MarketingModel from '../models/MarketingModel';

/**
 * @desc    Récupérer les données marketing pour une période
 */
export const getMarketingStats = async (req: Request, res: Response) => {
    try {
        const stats = await MarketingModel.find().sort({ date: -1 }).limit(30);
        res.status(200).json(stats);
    } catch (error: any) {
        res.status(500).json({ message: 'Erreur lors de la récupération des stats marketing.' });
    }
};

/**
 * @desc    Enregistrer ou mettre à jour les données marketing du jour
 */
export const upsertMarketingData = async (req: Request, res: Response) => {
    try {
        const { date, spend, impressions, clicks, orders, revenue } = req.body;
        
        const marketingDate = date ? new Date(date) : new Date();
        marketingDate.setHours(0, 0, 0, 0);

        // Calculs automatiques
        const cpm = impressions > 0 ? (spend / impressions) * 1000 : 0;
        const ctr = impressions > 0 ? (clicks / impressions) * 100 : 0;
        const cpc = clicks > 0 ? spend / clicks : 0;
        const cr = clicks > 0 ? (orders / clicks) * 100 : 0;
        const roas = spend > 0 ? revenue / spend : 0;
        const cpa = orders > 0 ? spend / orders : 0;

        const marketingData = await MarketingModel.findOneAndUpdate(
            { date: marketingDate },
            {
                spend,
                impressions,
                clicks,
                orders,
                revenue,
                cpm,
                ctr,
                cpc,
                cr,
                roas,
                cpa
            },
            { upsert: true, new: true }
        );

        res.status(200).json(marketingData);
    } catch (error: any) {
        res.status(500).json({ message: 'Erreur lors de l\'enregistrement des données marketing.' });
    }
};
