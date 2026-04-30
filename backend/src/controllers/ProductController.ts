import { Request, Response } from 'express';
import { AuthenticatedRequest } from '../middleware/AuthMiddleware';
import ProductModel from '../models/ProductModel';
import { validateProduct } from '../validations/ProductValidation';
export const getProducts = async (req: Request, res: Response) => {
    try {
        const products = await ProductModel.find({});
        res.status(200).json(products);

    } catch (error) {
        console.error('Erreur lors de la récupération des produits:', error);
        res.status(500).json({ message: 'Erreur Serveur Interne' });
    }
};
export const getProductById = async (req: Request, res: Response) => {
   
    const productId = req.params.id;
    const product = await ProductModel.findById(productId);
    if (product) {
        res.json(product); 
    } else {
        res.status(404);
        throw new Error('Produit non trouvé');
    }
};
export const updateExistingProducts =async (req: Request, res: Response) => {
    const defaultUpdateFields = {
        countInStock: 10, 
        rating: 4.5,
        reviewCount: 50,
        weight: '500g',
        origin: 'Tunisie',
        benefits: ['Riche en vitamines', '100% Naturel', 'Sans conservateurs'],
        ingredients: ['Ingrédients non spécifiés (À mettre à jour)'],
    };
    const result = await ProductModel.updateMany(
        { $or: [{ rating: { $exists: false } }, { countInStock: 0 }] },
        { 
            $set: { ...defaultUpdateFields } 
        },
        { runValidators: false } 
    );

    if (result.modifiedCount > 0) {
        res.status(200).json({ 
            message: `${result.modifiedCount} produits mis à jour avec le stock et les champs manquants.`,
            details: result
        });
    } else {
        res.status(200).json({ message: "Aucun produit trouvé à mettre à jour (ou stock déjà > 0)." });
    }
};
export const createProduct = async (req: Request, res: Response) => {
    try {
        const validation = validateProduct(req.body);
        if (!validation.success) {
            return res.status(400).json({ 
                message: 'Données invalides', 
                errors: validation.error.format() 
            });
        }

        const { 
            name, price, description, images, category, 
            countInStock, weight, ingredients, benefits, origin ,location
        } = validation.data;

        const product = new ProductModel({
            name,
            price,
            description,
            images,
            category,
            countInStock: countInStock || 0,
            weight: weight || 'N/A',
            ingredients: ingredients || [],
            benefits: benefits || [],
            origin: origin || 'Tunisie',
            location: location || { latitude: 34.5, longitude: 9.5 },
            rating: 0,
            reviewCount: 0
        });

        const createdProduct = await product.save();
        res.status(201).json(createdProduct);
    } catch (error) {
        res.status(400).json({ message: 'Données de produit invalides' });
    }
};
export const updateProduct = async (req: Request, res: Response) => {
  try {
    const product = await ProductModel.findById(req.params.id);

    if (product) {
      // Validation sélective pour la mise à jour
      const validation = validateProduct({ ...product.toObject(), ...req.body });
      if (!validation.success) {
          return res.status(400).json({ 
              message: 'Données de mise à jour invalides', 
              errors: validation.error.format() 
          });
      }

      const validatedData = validation.data;
      product.name = validatedData.name;
      product.price = validatedData.price;
      product.description = validatedData.description;
      product.images = validatedData.images;
      product.category = validatedData.category;
      product.countInStock = validatedData.countInStock;
      product.weight = validatedData.weight || product.weight;
      product.ingredients = validatedData.ingredients || product.ingredients;
      product.benefits = validatedData.benefits || product.benefits;
      product.origin = validatedData.origin || product.origin;
      product.location = validatedData.location || product.location;

      const updatedProduct = await product.save();
      res.json(updatedProduct);
    } else {
      res.status(404).json({ message: 'Produit non trouvé' });
    }
  } catch (error) {
  console.error('Erreur maj produit:', error);

  res.status(400).json({ 
    message: error instanceof Error 
      ? error.message 
      : 'Erreur lors de la mise à jour',
    details: error
  });
}
};
export const deleteProduct = async (req: Request, res: Response) => {
    try {
        const product = await ProductModel.findById(req.params.id);

        if (product) {
            await product.deleteOne();
            res.json({ message: 'Produit supprimé avec succès' });
        } else {
            res.status(404).json({ message: 'Produit non trouvé' });
        }
    } catch (error) {
        res.status(500).json({ message: 'Erreur lors de la suppression' });
    }
};

export const createProductReview = async (req: AuthenticatedRequest, res: Response) => {
    try {
        const { rating, comment } = req.body;
        const productId = req.params.id;

        if (!req.user) {
            res.status(401).json({ message: 'Non authentifié' });
            return;
        }

        const product = await ProductModel.findById(productId);

        if (product) {
            const alreadyReviewed = product.reviews.find(
                (r) => r.user.toString() === req.user?._id.toString()
            );

            if (alreadyReviewed) {
                res.status(400).json({ message: 'Vous avez déjà donné un avis sur ce produit' });
                return;
            }

            const review = {
                user: req.user._id,
                name: `${req.user.firstName} ${req.user.lastName}`,
                rating: Number(rating),
                comment,
            };

            product.reviews.push(review as any);
            product.reviewCount = product.reviews.length;
            product.rating =
                product.reviews.reduce((acc, item) => item.rating + acc, 0) / product.reviews.length;

            await product.save();
            res.status(201).json({ message: 'Avis ajouté avec succès' });
        } else {
            res.status(404).json({ message: 'Produit non trouvé' });
        }
    } catch (error) {
        console.error('Erreur lors de l\'ajout de l\'avis:', error);
        res.status(500).json({ message: 'Erreur Serveur Interne' });
    }
};