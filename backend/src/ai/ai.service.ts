import {
  GoogleGenAI,
  Type,
  type Content,
  type FunctionDeclaration,
} from '@google/genai';
import { Inject, Injectable, Logger, Optional } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';

import { AnalyticsService } from '../analytics/analytics.service';
import { BillingService } from '../billing/billing.service';
import { BudgetService } from '../budget/budget.service';
import {
  calculateMonthlyEquivalent,
  formatDateOnly,
  roundMoney,
} from '../common/utils/billing.util';
import { SubscriptionStatus, User } from '../generated/prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import { AiChatDto } from './dto/ai-chat.dto';

export interface GeminiModelsClient {
  generateContent(params: {
    model: string;
    contents: Content[] | string;
    config?: Record<string, unknown>;
  }): Promise<{
    text?: string;
    candidates?: { content?: Content }[];
    functionCalls?: { id?: string; name?: string; args?: Record<string, unknown> }[];
  }>;
}

export const AI_GENAI_CLIENT = 'AI_GENAI_CLIENT';

const SYSTEM_INSTRUCTION = `You are SubTrack Assistant, a focused financial helper for the SubTrack subscription tracking app.
Strict boundaries you must ALWAYS follow:
1. Only analyze subscription, billing history, budget, and reminder records retrieved via your function tools for the authenticated user.
2. NEVER pretend to inspect external bank accounts, card balances, UPI/bank transactions outside SubTrack, or external service watch/usage hours. If asked, clearly clarify that SubTrack only tracks the subscriptions and payment history stored in the user's SubTrack account.
3. Never invent prices, renewal dates, or savings amounts that were not returned by tools.
4. Keep responses concise, structured, and easy to skim on mobile.`;

const FUNCTION_DECLARATIONS: FunctionDeclaration[] = [
  {
    name: 'get_spending_summary',
    description:
      'Returns the user current monthly/annual subscription spend, active/trial counts, category breakdown, and top plans.',
  },
  {
    name: 'list_user_subscriptions',
    description: 'Lists the user subscriptions tracked inside SubTrack with optional filters.',
    parameters: {
      type: Type.OBJECT,
      properties: {
        status: {
          type: Type.STRING,
          description: 'Filter by status: ACTIVE, TRIAL, PAUSED, CANCELLED, ARCHIVED',
        },
        categorySlug: {
          type: Type.STRING,
          description: 'Optional category slug such as entertainment, music, productivity, ai_tools',
        },
        isTrial: {
          type: Type.BOOLEAN,
          description: 'Filter to free trial subscriptions only when true',
        },
      },
    },
  },
  {
    name: 'get_upcoming_renewals',
    description: 'Returns upcoming subscription renewals and ending free trials within N days.',
    parameters: {
      type: Type.OBJECT,
      properties: {
        days: {
          type: Type.INTEGER,
          description: 'Number of days ahead to check (default 30, max 365)',
        },
      },
    },
  },
  {
    name: 'get_budget_status',
    description: 'Returns monthly budget limit, alert thresholds, utilization %, and remaining budget.',
  },
  {
    name: 'calculate_savings_scenarios',
    description:
      'Calculates monthly and annual savings if specific tracked subscriptions were cancelled.',
    parameters: {
      type: Type.OBJECT,
      properties: {
        serviceNames: {
          type: Type.ARRAY,
          items: { type: Type.STRING },
          description: 'Service names from the user subscriptions to include in the savings simulation.',
        },
      },
      required: ['serviceNames'],
    },
  },
];

function formatMoney(amount: number, currency: string): string {
  try {
    return new Intl.NumberFormat('en-IN', {
      style: 'currency',
      currency: currency.toUpperCase(),
      minimumFractionDigits: amount % 1 === 0 ? 0 : 2,
      maximumFractionDigits: 2,
    }).format(amount);
  } catch {
    return `${currency.toUpperCase()} ${amount.toFixed(2)}`;
  }
}

@Injectable()
export class AiService {
  private readonly logger = new Logger(AiService.name);
  private readonly apiKey: string;
  private readonly model: string;
  private readonly modelsClient: GeminiModelsClient | null;

  constructor(
    private readonly configService: ConfigService,
    private readonly prisma: PrismaService,
    private readonly analyticsService: AnalyticsService,
    private readonly billingService: BillingService,
    private readonly budgetService: BudgetService,
    @Optional()
    @Inject(AI_GENAI_CLIENT)
    injectedClient?: GeminiModelsClient,
  ) {
    this.apiKey = (this.configService.get<string>('GEMINI_API_KEY') ?? '').trim();
    this.model = (this.configService.get<string>('GEMINI_MODEL') ?? 'gemini-2.5-flash').trim();

    if (injectedClient) {
      this.modelsClient = injectedClient;
    } else if (this.apiKey) {
      const sdk = new GoogleGenAI({ apiKey: this.apiKey });
      this.modelsClient = sdk.models as unknown as GeminiModelsClient;
    } else {
      this.modelsClient = null;
    }
  }

  getStatus() {
    return {
      geminiConfigured: Boolean(this.modelsClient),
      model: this.model,
      scope: 'subtrack_account_only',
    };
  }

  async chat(user: User, dto: AiChatDto) {
    const toolsUsed: string[] = [];

    if (this.modelsClient) {
      try {
        const geminiReply = await this.runGeminiWithTools(user, dto, toolsUsed);
        if (geminiReply) {
          return {
            reply: geminiReply,
            mode: 'gemini' as const,
            model: this.model,
            toolsUsed: Array.from(new Set(toolsUsed)),
            disclaimer:
              'Analyzes only subscriptions, payment logs, and budgets recorded in your SubTrack account.',
          };
        }
      } catch (error) {
        this.logger.warn(
          `Gemini API call failed; falling back to grounded responder: ${
            error instanceof Error ? error.message : String(error)
          }`,
        );
      }
    }

    const fallback = await this.buildGroundedFallback(user, dto.message, toolsUsed);
    return {
      reply: fallback,
      mode: 'grounded_fallback' as const,
      model: this.model,
      toolsUsed: Array.from(new Set(toolsUsed)),
      disclaimer:
        'Analyzes only subscriptions, payment logs, and budgets recorded in your SubTrack account.',
    };
  }

  private async runGeminiWithTools(
    user: User,
    dto: AiChatDto,
    toolsUsed: string[],
  ): Promise<string | null> {
    if (!this.modelsClient) return null;

    const contents: Content[] = [
      ...(dto.history ?? []).map((turn) => ({
        role: turn.role === 'assistant' ? 'model' : 'user',
        parts: [{ text: turn.text }],
      })),
      {
        role: 'user',
        parts: [{ text: dto.message }],
      },
    ];

    const maxHops = 4;
    for (let hop = 0; hop < maxHops; hop++) {
      const response = await this.modelsClient.generateContent({
        model: this.model,
        contents,
        config: {
          systemInstruction: SYSTEM_INSTRUCTION,
          tools: [{ functionDeclarations: FUNCTION_DECLARATIONS }],
          temperature: 0.2,
        },
      });

      const functionCalls = response.functionCalls ?? [];
      if (functionCalls.length === 0) {
        return response.text?.trim() || null;
      }

      const modelContent: Content = response.candidates?.[0]?.content ?? {
        role: 'model',
        parts: functionCalls.map((fc) => ({
          functionCall: { name: fc.name, args: fc.args },
        })),
      };
      contents.push(modelContent);

      const responseParts = await Promise.all(
        functionCalls.map(async (call) => {
          const toolName = call.name ?? 'unknown_tool';
          toolsUsed.push(toolName);
          const output = await this.executeTool(user, toolName, call.args ?? {});
          return {
            functionResponse: {
              id: call.id,
              name: toolName,
              response: { output },
            },
          };
        }),
      );

      contents.push({
        role: 'user',
        parts: responseParts,
      });
    }

    return null;
  }

  async executeTool(
    user: User,
    name: string,
    args: Record<string, unknown>,
  ): Promise<Record<string, unknown>> {
    switch (name) {
      case 'get_spending_summary': {
        const overview = await this.analyticsService.getOverview(user, 'month');
        return overview as unknown as Record<string, unknown>;
      }

      case 'list_user_subscriptions': {
        const statusArg =
          typeof args.status === 'string' ? args.status.toUpperCase() : undefined;
        const allowedStatuses = Object.values(SubscriptionStatus) as string[];
        const validStatus =
          statusArg && allowedStatuses.includes(statusArg)
            ? (statusArg as SubscriptionStatus)
            : undefined;
        const categorySlug =
          typeof args.categorySlug === 'string'
            ? args.categorySlug.trim().toLowerCase()
            : undefined;
        const isTrial = typeof args.isTrial === 'boolean' ? args.isTrial : undefined;

        const subs = await this.prisma.subscription.findMany({
          where: {
            userId: user.id,
            ...(validStatus ? { status: validStatus } : {}),
            ...(isTrial !== undefined ? { isTrial } : {}),
            ...(categorySlug ? { category: { slug: categorySlug } } : {}),
          },
          include: {
            category: { select: { slug: true, name: true } },
          },
          orderBy: { nextPaymentDate: 'asc' },
          take: 50,
        });

        return {
          count: subs.length,
          subscriptions: subs.map((s) => ({
            id: s.id,
            serviceName: s.serviceName,
            category: s.category.name,
            categorySlug: s.category.slug,
            amount: Number(s.amount),
            monthlyEquivalent: calculateMonthlyEquivalent(
              Number(s.amount),
              s.billingFrequency,
              s.status === SubscriptionStatus.ACTIVE && !s.isTrial,
              s.customIntervalEvery,
              s.customIntervalUnit,
            ),
            currency: s.currency,
            billingFrequency: s.billingFrequency,
            status: s.status,
            isTrial: s.isTrial,
            nextPaymentDate: formatDateOnly(s.nextPaymentDate),
            trialEndDate: s.trialEndDate ? formatDateOnly(s.trialEndDate) : null,
          })),
        };
      }

      case 'get_upcoming_renewals': {
        const rawDays = typeof args.days === 'number' ? args.days : 30;
        const days = Math.min(365, Math.max(1, Math.round(rawDays)));
        const upcoming = await this.billingService.getUpcoming(user, days);
        return upcoming as unknown as Record<string, unknown>;
      }

      case 'get_budget_status': {
        const budget = await this.budgetService.getBudget(user);
        return budget as unknown as Record<string, unknown>;
      }

      case 'calculate_savings_scenarios': {
        const rawNames = Array.isArray(args.serviceNames) ? args.serviceNames : [];
        const targets = rawNames
          .map((n) => String(n).trim().toLowerCase())
          .filter(Boolean);

        const activeSubs = await this.prisma.subscription.findMany({
          where: {
            userId: user.id,
            status: SubscriptionStatus.ACTIVE,
            isTrial: false,
          },
        });

        const matched = activeSubs.filter((s) =>
          targets.some((t) => s.serviceName.toLowerCase().includes(t)),
        );

        const items = matched.map((s) => {
          const monthly = calculateMonthlyEquivalent(
            Number(s.amount),
            s.billingFrequency,
            true,
            s.customIntervalEvery,
            s.customIntervalUnit,
          );
          return {
            serviceName: s.serviceName,
            monthlySavings: monthly,
            annualSavings: roundMoney(monthly * 12),
            currency: s.currency,
          };
        });

        const totalMonthlySavings = roundMoney(
          items.reduce((sum, i) => sum + i.monthlySavings, 0),
        );

        return {
          currency: user.preferredCurrency,
          matchedCount: items.length,
          totalMonthlySavings,
          totalAnnualSavings: roundMoney(totalMonthlySavings * 12),
          matchedServices: items,
        };
      }

      default:
        return { error: `Unknown tool: ${name}` };
    }
  }

  private async buildGroundedFallback(
    user: User,
    question: string,
    toolsUsed: string[],
  ): Promise<string> {
    const q = question.toLowerCase();

    if (
      q.includes('bank') ||
      q.includes('card balance') ||
      q.includes('statement') ||
      q.includes('watch history') ||
      q.includes('usage hours')
    ) {
      return 'I can only analyze subscriptions, payment history logs, and budget settings recorded inside your SubTrack account — I do not have access to bank accounts, external card transactions, or third-party app usage data.';
    }

    toolsUsed.push('get_spending_summary');
    const overview = await this.analyticsService.getOverview(user, 'month');
    const cur = overview.currency;

    if (overview.activeCount === 0 && overview.trialCount === 0) {
      return 'You do not have any subscriptions recorded in SubTrack yet. Add a subscription first so I can calculate accurate spending and renewal insights.';
    }

    if (q.includes('trial')) {
      if (overview.trials.length === 0) {
        return 'You currently have no active free trials recorded in SubTrack.';
      }
      const lines = overview.trials
        .map(
          (t) =>
            `• ${t.serviceName}: ends on ${t.trialEndDate} (${t.daysRemaining}d left, converts to ${formatMoney(t.amount, t.currency)})`,
        )
        .join('\n');
      return `Active free trials (${overview.trials.length}):\n${lines}`;
    }

    if (q.includes('upcoming') || q.includes('renew') || q.includes('week') || q.includes('soon')) {
      toolsUsed.push('get_upcoming_renewals');
      const days = q.includes('week') ? 7 : 30;
      const upcoming = await this.billingService.getUpcoming(user, days);
      if (upcoming.items.length === 0) {
        return `No subscriptions or trials are due in the next ${days} days.`;
      }
      const lines = upcoming.items
        .slice(0, 6)
        .map(
          (item) =>
            `• ${item.serviceName}: ${item.isTrial ? 'Trial ends' : formatMoney(item.amount, item.currency)} on ${item.dueDate}`,
        )
        .join('\n');
      return `Upcoming in the next ${days} days (${upcoming.count}):\n${lines}`;
    }

    if (q.includes('budget') || q.includes('limit')) {
      toolsUsed.push('get_budget_status');
      const b = overview.budget;
      if (b.monthlyLimit <= 0) {
        return `You have not configured a monthly budget limit yet. Current active monthly spending is ${formatMoney(b.monthlySpending, cur)}.`;
      }
      return `Budget utilization is ${b.utilizationPct}% (${b.status}): ${formatMoney(b.monthlySpending, cur)} spent out of your ${formatMoney(b.monthlyLimit, b.currency)} monthly limit (${b.remaining >= 0 ? `${formatMoney(b.remaining, cur)} remaining` : `${formatMoney(Math.abs(b.remaining), cur)} over budget`}).`;
    }

    if (q.includes('expensive') || q.includes('highest') || q.includes('most') || q.includes('top')) {
      const top = overview.topSubscriptions.slice(0, 3);
      if (top.length === 0) return 'You have no active paid subscriptions recorded.';
      const lines = top
        .map(
          (s, idx) =>
            `${idx + 1}. ${s.serviceName} — ${formatMoney(s.monthlyEquivalent, s.currency)}/mo`,
        )
        .join('\n');
      return `Your highest monthly commitments:\n${lines}`;
    }

    const matchedCategory = overview.categoryBreakdown.find(
      (cat) =>
        q.includes(cat.name.toLowerCase()) ||
        q.includes(cat.slug.replace('_', ' ')),
    );
    if (matchedCategory) {
      return `You spend ${formatMoney(matchedCategory.monthlyTotal, cur)}/month (${formatMoney(matchedCategory.annualTotal, cur)}/year) across ${matchedCategory.count} ${matchedCategory.name.toLowerCase()} subscription(s).`;
    }

    if (q.includes('save') || q.includes('cancel') || q.includes('cut')) {
      if (overview.topSubscriptions.length === 0) {
        return 'Add active subscriptions first to compare cancellation savings.';
      }
      const biggest = overview.topSubscriptions[0];
      return `Pausing or cancelling your highest plan (${biggest.serviceName}) would save ${formatMoney(biggest.monthlyEquivalent, biggest.currency)}/month (${formatMoney(roundMoney(biggest.monthlyEquivalent * 12), biggest.currency)}/year).`;
    }

    return `Your tracked SubTrack spending is ${formatMoney(overview.monthlySpending, cur)}/month (${formatMoney(overview.annualProjection, cur)}/year) across ${overview.activeCount} active subscription(s) and ${overview.trialCount} trial(s).`;
  }
}
