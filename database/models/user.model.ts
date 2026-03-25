import { Schema, model, models, type Document, type Model } from 'mongoose';

export interface IUser extends Document {
  name: string;
  email: string;
  emailVerified: boolean;
  image?: string;
  virtualBalance: number;
  createdAt: Date;
  updatedAt: Date;
}

const UserSchema = new Schema<IUser>(
  {
    name: { type: String, required: true },
    email: { type: String, required: true, unique: true },
    emailVerified: { type: Boolean, default: false },
    image: { type: String },
    virtualBalance: { type: Number, default: 100000 },
  },
  { timestamps: true }
);

// Map to the existing "user" collection managed by Better Auth
export const User: Model<IUser> =
  (models?.user as Model<IUser>) || model<IUser>('user', UserSchema, 'user');
