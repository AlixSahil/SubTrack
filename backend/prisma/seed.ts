import 'dotenv/config';
import { PrismaPg } from '@prisma/adapter-pg';
import { PrismaClient } from '../src/generated/prisma/client';

export const DEFAULT_CATEGORIES = [
  { slug: 'entertainment', name: 'Entertainment', icon: 'Tv', color: '#6366F1' },
  { slug: 'music', name: 'Music', icon: 'Music', color: '#10B981' },
  { slug: 'productivity', name: 'Productivity', icon: 'Briefcase', color: '#3B82F6' },
  { slug: 'cloud_storage', name: 'Cloud Storage', icon: 'Cloud', color: '#0EA5E9' },
  { slug: 'ai_tools', name: 'AI Tools', icon: 'Sparkles', color: '#8B5CF6' },
  { slug: 'fitness', name: 'Fitness', icon: 'Dumbbell', color: '#F59E0B' },
  { slug: 'education', name: 'Education', icon: 'GraduationCap', color: '#14B8A6' },
  { slug: 'utilities', name: 'Utilities', icon: 'Wifi', color: '#64748B' },
  { slug: 'other', name: 'Other', icon: 'Layers', color: '#EC4899' },
] as const;

async function main() {
  const connectionString = process.env.DATABASE_URL;
  if (!connectionString) {
    throw new Error('DATABASE_URL must be configured before seeding.');
  }

  const adapter = new PrismaPg({ connectionString });
  const prisma = new PrismaClient({ adapter });

  try {
    for (const category of DEFAULT_CATEGORIES) {
      await prisma.category.upsert({
        where: { slug: category.slug },
        update: {
          name: category.name,
          icon: category.icon,
          color: category.color,
        },
        create: {
          slug: category.slug,
          name: category.name,
          icon: category.icon,
          color: category.color,
        },
      });
    }
    console.log(`Seeded ${DEFAULT_CATEGORIES.length} subscription categories.`);
  } finally {
    await prisma.$disconnect();
  }
}

if (require.main === module) {
  main().catch((err) => {
    console.error(err);
    process.exit(1);
  });
}
