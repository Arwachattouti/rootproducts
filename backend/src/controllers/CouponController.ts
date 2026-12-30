import { Request, Response } from 'express';
import { deleteRows, insertRow, selectOne, selectRows } from '../db/supabaseRest';
import { AuthenticatedRequest } from '../middleware/AuthMiddleware';
import { getRouteParam } from '../utils/RouteParams';

// @desc    Create a new coupon
// @route   POST /api/coupons
// @access  Private/Admin
export const createCoupon = async (req: AuthenticatedRequest, res: Response): Promise<void> => {
  try {
    const { code, discountType, discountValue, minOrderValue, maxUses, expiresAt } = req.body;

    const couponExists = await selectOne('coupons', { code: String(code).toUpperCase() });

    if (couponExists) {
      res.status(400).json({ message: 'Ce code promo existe déjà' });
      return;
    }

    const coupon = await insertRow('coupons', {
      code: code.toUpperCase(),
      discountType,
      discountValue,
      minOrderValue: minOrderValue || 0,
      maxUses: maxUses || null,
      expiresAt: expiresAt || null,
    });

    res.status(201).json(coupon);
  } catch (error: any) {
    res.status(500).json({ message: 'Erreur lors de la création du code promo', error: error.message });
  }
};

// @desc    Get all coupons
// @route   GET /api/coupons
// @access  Private/Admin
export const getCoupons = async (req: AuthenticatedRequest, res: Response): Promise<void> => {
  try {
    const coupons = await selectRows('coupons', { order: 'created_at.desc', limit: 1000 });
    res.json(coupons);
  } catch (error: any) {
    res.status(500).json({ message: 'Erreur lors de la récupération des codes promo', error: error.message });
  }
};

// @desc    Delete/Deactivate a coupon
// @route   DELETE /api/coupons/:id
// @access  Private/Admin
export const deleteCoupon = async (req: AuthenticatedRequest, res: Response): Promise<void> => {
  const id = getRouteParam(req, 'id');
  try {
    const coupon = await selectOne('coupons', { id });

    if (!coupon) {
      res.status(404).json({ message: 'Code promo introuvable' });
      return;
    }

    await deleteRows('coupons', { id });
    res.json({ message: 'Code promo supprimé' });
  } catch (error: any) {
    res.status(500).json({ message: 'Erreur lors de la suppression du code promo', error: error.message });
  }
};

// @desc    Validate a coupon and calculate discount
// @route   POST /api/coupons/validate
// @access  Public or Private/User
export const validateCoupon = async (req: Request, res: Response): Promise<void> => {
  try {
    const { code, orderValue } = req.body;

    if (!code || orderValue === undefined) {
      res.status(400).json({ message: 'Code et montant de commande requis' });
      return;
    }

    const coupon = await selectOne('coupons', { code: String(code).trim().toUpperCase(), isActive: true, isDemo: false });

    if (!coupon) {
      res.status(404).json({ message: 'Code promo invalide ou inactif' });
      return;
    }

    // Check expiration
    if (coupon.expiresAt && new Date(coupon.expiresAt) < new Date()) {
      res.status(400).json({ message: 'Ce code promo a expiré' });
      return;
    }

    // Check max uses
    if (coupon.maxUses !== null && coupon.usedCount >= coupon.maxUses) {
      res.status(400).json({ message: "Le nombre maximum d'utilisations a été atteint" });
      return;
    }

    // Check min order value
    if (orderValue < coupon.minOrderValue) {
      res.status(400).json({ message: `Le montant minimum d'achat pour ce code est de ${coupon.minOrderValue} DT` });
      return;
    }

    // Calculate discount
    let discountAmount = 0;
    if (coupon.discountType === 'percentage') {
      discountAmount = orderValue * (coupon.discountValue / 100);
    } else if (coupon.discountType === 'fixed') {
      discountAmount = coupon.discountValue;
    }

    // Ensure discount is not more than order value
    if (discountAmount > orderValue) {
      discountAmount = orderValue;
    }

    res.json({
      valid: true,
      discountAmount,
      couponCode: coupon.code,
      message: 'Code appliqué avec succès'
    });
  } catch (error: any) {
    res.status(500).json({ message: 'Erreur lors de la validation du code', error: error.message });
  }
};
