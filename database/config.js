export const online = process.env.RENDER === 'true' || process.env.NODE_ENV === 'production';

if (online && !process.env.DATABASE_URL) {
  throw new Error('Для публичного сервера укажите DATABASE_URL.');
}

export const databaseOptions = {
  connectionString: process.env.DATABASE_URL || undefined,
  connectionTimeoutMillis: online ? 15000 : 5000
};
