import mongoose from 'mongoose';

export async function connectDatabase(
  uri: string,
  options: { serverSelectionTimeoutMS?: number } = {}
): Promise<typeof mongoose> {
  mongoose.set('strictQuery', true);
  return mongoose.connect(uri, options);
}

export async function disconnectDatabase(): Promise<void> {
  await mongoose.disconnect();
}
