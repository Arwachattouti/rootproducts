import { describe, it, expect, jest, beforeEach } from '@jest/globals';
import mongoose from 'mongoose';
import OrderModel from '../models/OrderModel';
import UserModel from '../models/UserModel';
import VisitModel from '../models/VisitModel';
import ProductModel from '../models/ProductModel';
import MarketingModel from '../models/MarketingModel';
import { getAdminStats } from '../controllers/OrderController';

describe('KPI Logic - Admin Dashboard', () => {
    let defaultProduct: any;

    beforeEach(async () => {
        // Créer un produit par défaut pour les agrégations (Top Products / Categories)
        defaultProduct = await ProductModel.create({
            name: 'Default Product ' + Math.random(),
            description: 'Desc',
            price: 50,
            category: 'Nutrition',
            images: ['img.jpg'],
            origin: 'Tunisie',
            benefits: ['Good'],
            ingredients: ['Natural'],
            rating: 5,
            reviewCount: 1
        });

        // Créer une donnée marketing par défaut pour éviter les crashs de ROAS
        const startOfToday = new Date();
        startOfToday.setHours(0, 0, 0, 0);
        await MarketingModel.create({
            date: startOfToday,
            spend: 10,
            roas: 3.5
        });
    });
    
    it('should exclude cancelled orders from revenue calculation', async () => {
        // 1. Création d'un utilisateur de test
        const user = await UserModel.create({
            firstName: 'Test',
            lastName: 'User',
            email: 'test@example.com',
            password: 'password123',
            role: 'customer'
        });

        // 2. Création de commandes (1 valide, 1 annulée)
        await OrderModel.create([
            {
                user: user._id,
                items: [{ product: defaultProduct._id, name: defaultProduct.name, quantity: 1, price: 100, image: 'p1.jpg' }],
                total: 100,
                status: 'confirmed',
                shippingAddress: { street: 'S1', city: 'C1', postalCode: '1000', country: 'TN' },
                isPaid: true
            } as any,
            {
                user: user._id,
                items: [{ product: defaultProduct._id, name: defaultProduct.name, quantity: 1, price: 200, image: 'p2.jpg' }],
                total: 200,
                status: 'cancelled',
                shippingAddress: { street: 'S2', city: 'C2', postalCode: '2000', country: 'TN' },
                isPaid: false
            } as any
        ]);

        // Mock express req/res
        const req: any = { query: { range: '30d' } };
        const res: any = {
            status: jest.fn().mockReturnThis(),
            json: jest.fn()
        };

        await getAdminStats(req, res);

        // Vérification : Le CA aujourd'hui doit être 100 (le 200 annulé est ignoré)
        const responseData = res.json.mock.calls[0][0];
        expect(responseData.revenueToday).toBe(100);
        expect(responseData.totalOrdersToday).toBe(1);
    });

    it('should calculate conversion rate correctly based on unique visits', async () => {
        // 1. Simuler 10 visites uniques aujourd'hui
        for (let i = 1; i <= 10; i++) {
            await VisitModel.create({
                visitorId: `visitor_${i}`,
                path: '/',
                timestamp: new Date()
            });
        }

        // 2. Simuler 1 commande valide aujourd'hui
        const user = await UserModel.create({ firstName: 'U', lastName: 'V', email: 'e' + Math.random() + '@e.com', password: 'p', role: 'customer' });
        await OrderModel.create({
            user: user._id,
            items: [{ product: defaultProduct._id, name: defaultProduct.name, quantity: 1, price: 50, image: 'p.jpg' }],
            total: 50,
            status: 'confirmed',
            shippingAddress: { street: 'S', city: 'C', postalCode: 'P', country: 'T' },
            isPaid: true
        } as any);

        const req: any = { query: { range: '30d' } };
        const res: any = { status: jest.fn().mockReturnThis(), json: jest.fn() };

        await getAdminStats(req, res);

        const responseData = res.json.mock.calls[0][0];
        // 1 commande / 10 visites = 10%
        expect(responseData.conversionRate).toBe(10);
        expect(responseData.visitorsToday).toBe(10);
    });

    it('should cap conversion rate at 100% even with inconsistent data', async () => {
        // 1 visite mais 2 commandes (cas improbable mais possible si les logs de visites sont perdus)
        await VisitModel.create({ visitorId: 'v1', path: '/', timestamp: new Date() });
        
        const user = await UserModel.create({ firstName: 'U', lastName: 'V', email: 'e2' + Math.random() + '@e.com', password: 'p', role: 'customer' });
        await OrderModel.create([
            { user: user._id, items: [{ product: defaultProduct._id, name: defaultProduct.name, quantity: 1, price: 50, image: 'p.jpg' }], total: 50, status: 'confirmed', shippingAddress: { street: 'S', city: 'C', postalCode: 'P', country: 'T' }, isPaid: true } as any,
            { user: user._id, items: [{ product: defaultProduct._id, name: defaultProduct.name, quantity: 1, price: 60, image: 'p.jpg' }], total: 60, status: 'confirmed', shippingAddress: { street: 'S', city: 'C', postalCode: 'P', country: 'T' }, isPaid: true } as any
        ]);

        const req: any = { query: { range: '30d' } };
        const res: any = { status: jest.fn().mockReturnThis(), json: jest.fn() };

        await getAdminStats(req, res);

        const responseData = res.json.mock.calls[0][0];
        expect(responseData.conversionRate).toBe(100); // Ne doit pas dépasser 100%
    });

    it('should return 0 for AOV and conversion if no data exists', async () => {
        const req = { query: { range: '30d' } } as any;
        const res: any = { status: jest.fn().mockReturnThis(), json: jest.fn() };

        await getAdminStats(req, res);

        const responseData = res.json.mock.calls[0][0];
        expect(responseData.revenueToday).toBe(0);
        expect(responseData.avgOrderValue).toBe(0);
        expect(responseData.conversionRate).toBe(0);
    });
});
