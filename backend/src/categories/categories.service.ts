import { Injectable } from '@nestjs/common';

import { DEFAULT_CATEGORIES } from '../../prisma/seed';
import { PrismaService } from '../prisma/prisma.service';

export interface ServiceCatalogEntry {
  id: string;
  name: string;
  categorySlug: string;
  brandColor: string;
  monogram: string;
  defaultFrequency: 'WEEKLY' | 'MONTHLY' | 'QUARTERLY' | 'HALF_YEARLY' | 'YEARLY';
  description: string;
}

export const SERVICE_CATALOG: ServiceCatalogEntry[] = [
  {
    id: 'netflix',
    name: 'Netflix',
    categorySlug: 'entertainment',
    brandColor: '#E50914',
    monogram: 'N',
    defaultFrequency: 'MONTHLY',
    description: 'Movies, series, and originals streaming',
  },
  {
    id: 'spotify',
    name: 'Spotify',
    categorySlug: 'music',
    brandColor: '#1DB954',
    monogram: 'S',
    defaultFrequency: 'MONTHLY',
    description: 'Music and podcast streaming',
  },
  {
    id: 'youtube-premium',
    name: 'YouTube Premium',
    categorySlug: 'entertainment',
    brandColor: '#FF0000',
    monogram: 'YT',
    defaultFrequency: 'MONTHLY',
    description: 'Ad-free YouTube and YouTube Music',
  },
  {
    id: 'amazon-prime',
    name: 'Amazon Prime',
    categorySlug: 'entertainment',
    brandColor: '#00A8E1',
    monogram: 'P',
    defaultFrequency: 'YEARLY',
    description: 'Prime delivery, Prime Video & Music',
  },
  {
    id: 'chatgpt',
    name: 'ChatGPT Plus',
    categorySlug: 'ai_tools',
    brandColor: '#10A37F',
    monogram: 'AI',
    defaultFrequency: 'MONTHLY',
    description: 'OpenAI Plus & advanced reasoning models',
  },
  {
    id: 'google-one',
    name: 'Google One',
    categorySlug: 'cloud_storage',
    brandColor: '#4285F4',
    monogram: 'G1',
    defaultFrequency: 'MONTHLY',
    description: 'Google Drive, Photos & Gmail cloud storage',
  },
  {
    id: 'icloud-plus',
    name: 'iCloud+',
    categorySlug: 'cloud_storage',
    brandColor: '#0A84FF',
    monogram: 'iC',
    defaultFrequency: 'MONTHLY',
    description: 'Apple iCloud storage and Private Relay',
  },
  {
    id: 'microsoft-365',
    name: 'Microsoft 365',
    categorySlug: 'productivity',
    brandColor: '#D83B01',
    monogram: 'M',
    defaultFrequency: 'YEARLY',
    description: 'Office apps and 1 TB OneDrive storage',
  },
  {
    id: 'notion',
    name: 'Notion Plus',
    categorySlug: 'productivity',
    brandColor: '#191919',
    monogram: 'No',
    defaultFrequency: 'MONTHLY',
    description: 'Workspace, docs, and project wikis',
  },
  {
    id: 'claude-pro',
    name: 'Claude Pro',
    categorySlug: 'ai_tools',
    brandColor: '#D97757',
    monogram: 'Cl',
    defaultFrequency: 'MONTHLY',
    description: 'Anthropic AI assistant membership',
  },
  {
    id: 'cult-fit',
    name: 'Gym / Cult.fit',
    categorySlug: 'fitness',
    brandColor: '#F59E0B',
    monogram: 'GF',
    defaultFrequency: 'MONTHLY',
    description: 'Gym access and fitness classes',
  },
  {
    id: 'coursera',
    name: 'Coursera Plus',
    categorySlug: 'education',
    brandColor: '#0056D2',
    monogram: 'Co',
    defaultFrequency: 'YEARLY',
    description: 'Online courses and certifications',
  },
  {
    id: 'jiofiber',
    name: 'Internet / Fiber Plan',
    categorySlug: 'utilities',
    brandColor: '#0F62FE',
    monogram: 'Wi',
    defaultFrequency: 'MONTHLY',
    description: 'Home broadband or mobile postpaid plan',
  },
  {
    id: 'hosting-domain',
    name: 'Hosting & Domains',
    categorySlug: 'utilities',
    brandColor: '#475569',
    monogram: 'HD',
    defaultFrequency: 'YEARLY',
    description: 'Cloud VPS, DNS, and domain renewals',
  },
];

@Injectable()
export class CategoriesService {
  constructor(private readonly prisma: PrismaService) {}

  async findAll() {
    const existing = await this.prisma.category.findMany({
      orderBy: { name: 'asc' },
    });

    if (existing.length > 0) {
      return existing;
    }

    await this.prisma.category.createMany({
      data: DEFAULT_CATEGORIES.map((c) => ({
        slug: c.slug,
        name: c.name,
        icon: c.icon,
        color: c.color,
      })),
      skipDuplicates: true,
    });

    return this.prisma.category.findMany({
      orderBy: { name: 'asc' },
    });
  }

  getCatalog(): ServiceCatalogEntry[] {
    return SERVICE_CATALOG;
  }
}
