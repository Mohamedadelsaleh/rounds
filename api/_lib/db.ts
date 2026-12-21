import { MongoClient, type Db } from 'mongodb';

let cached: { client: MongoClient; db: Db } | null = null;

/** One client per lambda instance. The database comes from the URI, which carries /rounds. */
export async function getDb(): Promise<Db> {
  if (cached) return cached.db;
  const uri = process.env.MONGODB_URI;
  if (!uri) throw new Error('MONGODB_URI is not set');
  const client = new MongoClient(uri, { maxPoolSize: 5, serverSelectionTimeoutMS: 8000 });
  await client.connect();
  cached = { client, db: client.db() };
  return cached.db;
}
