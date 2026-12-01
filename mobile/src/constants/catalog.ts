import { CategoryColors } from '@/constants/theme';
import { CatalogService, Category, CategoryId } from '@/types/subscription';

export const CATEGORIES: Category[] = [
  { id: 'entertainment', name: 'Entertainment', color: CategoryColors.entertainment, icon: 'Tv' },
  { id: 'music', name: 'Music', color: CategoryColors.music, icon: 'Music' },
  { id: 'productivity', name: 'Productivity', color: CategoryColors.productivity, icon: 'Briefcase' },
  { id: 'cloud_storage', name: 'Cloud Storage', color: CategoryColors.cloud_storage, icon: 'Cloud' },
  { id: 'ai_tools', name: 'AI Tools', color: CategoryColors.ai_tools, icon: 'Sparkles' },
  { id: 'fitness', name: 'Fitness', color: CategoryColors.fitness, icon: 'Dumbbell' },
  { id: 'education', name: 'Education', color: CategoryColors.education, icon: 'GraduationCap' },
  { id: 'utilities', name: 'Utilities', color: CategoryColors.utilities, icon: 'Wifi' },
  { id: 'other', name: 'Other', color: CategoryColors.other, icon: 'Layers' },
];

export const CATEGORY_MAP: Record<CategoryId, Category> = CATEGORIES.reduce(
  (acc, category) => {
    acc[category.id] = category;
    return acc;
  },
  {} as Record<CategoryId, Category>,
);

export const SERVICE_CATALOG: CatalogService[] = [
  {
    id: 'netflix',
    name: 'Netflix',
    categoryId: 'entertainment',
    brandColor: '#E50914',
    monogram: 'N',
    defaultFrequency: 'monthly',
    description: 'Movies, series, and originals streaming',
  },
  {
    id: 'spotify',
    name: 'Spotify',
    categoryId: 'music',
    brandColor: '#1DB954',
    monogram: 'S',
    defaultFrequency: 'monthly',
    description: 'Music and podcast streaming',
  },
  {
    id: 'youtube-premium',
    name: 'YouTube Premium',
    categoryId: 'entertainment',
    brandColor: '#FF0000',
    monogram: 'YT',
    defaultFrequency: 'monthly',
    description: 'Ad-free YouTube and YouTube Music',
  },
  {
    id: 'amazon-prime',
    name: 'Amazon Prime',
    categoryId: 'entertainment',
    brandColor: '#00A8E1',
    monogram: 'P',
    defaultFrequency: 'yearly',
    description: 'Prime delivery, Prime Video & Music',
  },
  {
    id: 'chatgpt',
    name: 'ChatGPT Plus',
    categoryId: 'ai_tools',
    brandColor: '#10A37F',
    monogram: 'AI',
    defaultFrequency: 'monthly',
    description: 'OpenAI Plus & advanced reasoning models',
  },
  {
    id: 'google-one',
    name: 'Google One',
    categoryId: 'cloud_storage',
    brandColor: '#4285F4',
    monogram: 'G1',
    defaultFrequency: 'monthly',
    description: 'Google Drive, Photos & Gmail cloud storage',
  },
  {
    id: 'icloud-plus',
    name: 'iCloud+',
    categoryId: 'cloud_storage',
    brandColor: '#0A84FF',
    monogram: 'iC',
    defaultFrequency: 'monthly',
    description: 'Apple iCloud storage and Private Relay',
  },
  {
    id: 'microsoft-365',
    name: 'Microsoft 365',
    categoryId: 'productivity',
    brandColor: '#D83B01',
    monogram: 'M',
    defaultFrequency: 'yearly',
    description: 'Office apps and 1 TB OneDrive storage',
  },
  {
    id: 'notion',
    name: 'Notion Plus',
    categoryId: 'productivity',
    brandColor: '#191919',
    monogram: 'No',
    defaultFrequency: 'monthly',
    description: 'Workspace, docs, and project wikis',
  },
  {
    id: 'claude-pro',
    name: 'Claude Pro',
    categoryId: 'ai_tools',
    brandColor: '#D97757',
    monogram: 'Cl',
    defaultFrequency: 'monthly',
    description: 'Anthropic AI assistant membership',
  },
  {
    id: 'cult-fit',
    name: 'Gym / Cult.fit',
    categoryId: 'fitness',
    brandColor: '#F59E0B',
    monogram: 'GF',
    defaultFrequency: 'monthly',
    description: 'Gym access and fitness classes',
  },
  {
    id: 'coursera',
    name: 'Coursera Plus',
    categoryId: 'education',
    brandColor: '#0056D2',
    monogram: 'Co',
    defaultFrequency: 'yearly',
    description: 'Online courses and certifications',
  },
  {
    id: 'jiofiber',
    name: 'Internet / Fiber Plan',
    categoryId: 'utilities',
    brandColor: '#0F62FE',
    monogram: 'Wi',
    defaultFrequency: 'monthly',
    description: 'Home broadband or mobile postpaid plan',
  },
  {
    id: 'hosting-domain',
    name: 'Hosting & Domains',
    categoryId: 'utilities',
    brandColor: '#475569',
    monogram: 'HD',
    defaultFrequency: 'yearly',
    description: 'Cloud VPS, DNS, and domain renewals',
  },
];

export const CURRENCY_OPTIONS = [
  { code: 'INR', symbol: '₹', name: 'Indian Rupee' },
  { code: 'USD', symbol: '$', name: 'US Dollar' },
  { code: 'EUR', symbol: '€', name: 'Euro' },
  { code: 'GBP', symbol: '£', name: 'British Pound' },
  { code: 'SGD', symbol: 'S$', name: 'Singapore Dollar' },
  { code: 'AED', symbol: 'AED', name: 'UAE Dirham' },
] as const;

export const REMINDER_DAY_OPTIONS = [
  { days: 7, label: '7 days before' },
  { days: 3, label: '3 days before' },
  { days: 1, label: '1 day before' },
  { days: 0, label: 'On renewal date' },
] as const;
