import mongoose, { Document, Schema } from 'mongoose';

export interface IMessage extends Document {
  name: string;
  email: string;
  subject: string;
  message: string;
  status: 'pending' | 'read' | 'replied';
  user?: mongoose.Schema.Types.ObjectId;
  createdAt: Date;
  updatedAt: Date;
}

const MessageSchema: Schema = new Schema(
  {
    name: {
      type: String,
      required: [true, 'Veuillez ajouter un nom.'],
      trim: true,
    },
    email: {
      type: String,
      required: [true, 'Veuillez ajouter un email.'],
      trim: true,
      lowercase: true,
    },
    subject: {
      type: String,
      required: [true, 'Veuillez ajouter un sujet.'],
    },
    message: {
      type: String,
      required: [true, 'Veuillez ajouter un contenu.'],
    },
    status: {
      type: String,
      enum: ['pending', 'read', 'replied'],
      default: 'pending',
    },
    user: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: false,
    },
  },
  {
    timestamps: true,
  }
);

const MessageModel = mongoose.model<IMessage>('Message', MessageSchema);
export default MessageModel;
