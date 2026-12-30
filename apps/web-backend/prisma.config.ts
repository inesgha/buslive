// Configuration du CLI Prisma (generate, db push, studio…).
// Prisma 7 ne lit plus le .env tout seul : on le charge explicitement.
import 'dotenv/config';
import { defineConfig } from 'prisma/config';

// Web backend : pas de migrations versionnées pour le dev (on utilise
// « prisma db push »). Le schéma est PostGIS-free (GeoJSON en JSON), adapté à Neon.
export default defineConfig({
  schema: 'prisma/schema.prisma',
  migrations: { ignoreMigrationsFolder: true },
  datasource: {
    // process.env plutôt que env('DATABASE_URL') : env() échoue si la variable
    // manque, ce qui casserait « prisma generate » (lancé par « pnpm install »)
    // sur un clone neuf ou en CI. Les commandes qui touchent la base signalent
    // elles-mêmes l'absence d'URL.
    url: process.env.DATABASE_URL,
  },
});
