import mongoose, { Document, Schema } from 'mongoose';

export interface IVariation {
  _id?: mongoose.Types.ObjectId;
  weight: string;
  price: number;
  countInStock: number;
  originalPrice?: number;
}

export interface IReview extends Document {
  user: mongoose.Schema.Types.ObjectId;
  name: string;
  rating: number;
  comment: string;
  createdAt: Date;
  updatedAt: Date;
}

export interface IProduct extends Document {
  name: string;
  description: string;
  price?: number; // Optionnel si variations existe
  category: string;
  images: string[];
  countInStock?: number; // Optionnel si variations existe
  originalPrice?: number;
  variations: IVariation[];
  seo: {
    title?: string;
    description?: string;
    keywords?: string[];
  };
  reviews: IReview[];
  rating: number;
  reviewCount: number;
  weight?: string; // Optionnel si variations existe
  origin: string;
  location: {
    latitude: number;
    longitude: number;
  };
  benefits: string[];
  ingredients: string[];
  brand?: string;
  user: mongoose.Schema.Types.ObjectId;
  alertThreshold?: number;
  createdAt: Date;
  updatedAt: Date;
}

const ProductSchema: Schema = new Schema(
  {
    name: {
      type: String,
      required: [true, 'Veuillez ajouter un nom de produit.'],
      trim: true,
      unique: true
    },
    description: {
      type: String,
      required: [true, 'Veuillez ajouter une description du produit.']
    },
    price: {
      type: Number,
      required: false,
      default: 0,
      min: 0
    },
    originalPrice: {
      type: Number,
      min: 0,
      default: undefined
    },
    variations: [
      {
        weight: { type: String, required: true },
        price: { type: Number, required: true, min: 0 },
        countInStock: { type: Number, required: true, min: 0, default: 0 },
        originalPrice: { type: Number, min: 0 }
      }
    ],
    seo: {
      title: { type: String },
      description: { type: String },
      keywords: { type: [String] }
    },
    category: {
      type: String,
      required: [true, 'Veuillez spécifier la catégorie du produit.']
    },
    images: {
      type: [String],
      required: [true, 'Veuillez fournir les URLs ou les chemins des images.']
    },
    countInStock: {
      type: Number,
      required: false,
      default: 0,
      min: 0
    },
    rating: {
      type: Number,
      default: 0,
      min: 0,
      max: 5,
      required: true
    },
    reviewCount: {
      type: Number,
      default: 0,
      min: 0,
      required: true
    },
    weight: {
      type: String,
      required: false
    },
    origin: {
      type: String,
      required: [true, "Veuillez ajouter l'origine du produit."]
    },
    location: {
      latitude: {
        type: Number,
        required: false
      },
      longitude: {
        type: Number,
        required: false
      }
    },
    benefits: {
      type: [String],
      required: [true, 'Veuillez lister les bienfaits du produit.']
    },
    ingredients: {
      type: [String],
      required: [true, 'Veuillez lister les ingrédients du produit.']
    },
    user: {
      type: mongoose.Schema.Types.ObjectId,
      required: false,
      ref: 'User'
    },
    brand: {
      type: String,
      required: false
    },
    alertThreshold: {
      type: Number,
      default: 10,
      min: 0
    },
    reviews: [
      {
        user: {
          type: mongoose.Schema.Types.ObjectId,
          required: true,
          ref: 'User',
        },
        name: { type: String, required: true },
        rating: { type: Number, required: true },
        comment: { type: String, required: true },
      },
      { timestamps: true }
    ]
  },
  {
    timestamps: true
  }
);

// Indexes for performance optimization
ProductSchema.index({ name: 'text', description: 'text' }); // Full-text search
ProductSchema.index({ category: 1 }); // Filter by category
ProductSchema.index({ countInStock: 1 }); // Low stock alerts
ProductSchema.index({ createdAt: -1 }); // Sort by newest

const ProductModel = mongoose.model<IProduct>('Product', ProductSchema);

export default ProductModel;