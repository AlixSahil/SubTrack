import { INestApplication, ValidationPipe } from '@nestjs/common';
import { DocumentBuilder, SwaggerModule } from '@nestjs/swagger';
import { Test } from '@nestjs/testing';
import * as jwt from 'jsonwebtoken';
import request from 'supertest';

import { AppModule } from '../src/app.module';
import { HttpExceptionFilter } from '../src/common/filters/http-exception.filter';
import {
  BillingFrequency,
  DevicePlatform,
  NotificationDeliveryStatus,
  PaymentStatus,
  PlanTier,
  Prisma,
  SubscriptionStatus,
} from '../src/generated/prisma/client';
import { PrismaService } from '../src/prisma/prisma.service';

describe('SubTrack Backend API (Integration)', () => {
  let app: INestApplication;
  const jwtSecret = 'integration-test-jwt-secret-32-chars';

  const mockUser = {
    id: '11111111-1111-4111-8111-111111111111',
    supabaseUserId: 'supa-user-01',
    name: 'Aarav',
    email: 'aarav@subtrack.app',
    preferredCurrency: 'INR',
    timezone: 'Asia/Kolkata',
    planTier: PlanTier.FREE,
    notificationsEnabled: true,
    defaultReminderDays: [7, 3, 1, 0],
    onboardingCompleted: true,
    createdAt: new Date(),
    updatedAt: new Date(),
  };

  interface MockPrisma {
    $connect: ReturnType<typeof vi.fn>;
    $disconnect: ReturnType<typeof vi.fn>;
    $queryRaw: ReturnType<typeof vi.fn>;
    $transaction: ReturnType<typeof vi.fn>;
    user: Record<string, ReturnType<typeof vi.fn>>;
    category: Record<string, ReturnType<typeof vi.fn>>;
    subscription: Record<string, ReturnType<typeof vi.fn>>;
    paymentHistory: Record<string, ReturnType<typeof vi.fn>>;
    reminder: Record<string, ReturnType<typeof vi.fn>>;
    notificationDevice: Record<string, ReturnType<typeof vi.fn>>;
    notificationLog: Record<string, ReturnType<typeof vi.fn>>;
    budget: Record<string, ReturnType<typeof vi.fn>>;
  }

  const mockPrisma: MockPrisma = {
    $connect: vi.fn(),
    $disconnect: vi.fn(),
    $queryRaw: vi.fn().mockResolvedValue([{ '?column?': 1 }]),
    $transaction: vi.fn(async (arg: unknown): Promise<unknown> => {
      if (typeof arg === 'function') {
        return (arg as (tx: MockPrisma) => Promise<unknown>)(mockPrisma);
      }
      return Promise.all(arg as Promise<unknown>[]);
    }),
    user: {
      findUnique: vi.fn().mockResolvedValue(mockUser),
      findUniqueOrThrow: vi.fn().mockResolvedValue(mockUser),
      upsert: vi.fn().mockResolvedValue(mockUser),
      update: vi.fn().mockResolvedValue(mockUser),
      delete: vi.fn().mockResolvedValue(mockUser),
    },
    category: {
      findMany: vi.fn().mockResolvedValue([
        {
          id: '22222222-2222-4222-8222-222222222222',
          slug: 'entertainment',
          name: 'Entertainment',
          icon: 'Tv',
          color: '#6366F1',
          createdAt: new Date(),
        },
      ]),
      findFirst: vi.fn().mockResolvedValue({ id: '22222222-2222-4222-8222-222222222222' }),
      createMany: vi.fn(),
    },
    subscription: {
      count: vi.fn().mockResolvedValue(1),
      findMany: vi.fn().mockResolvedValue([]),
      findFirst: vi.fn().mockResolvedValue(null),
      findUnique: vi.fn().mockResolvedValue(null),
      create: vi.fn(),
      update: vi.fn(),
      delete: vi.fn(),
    },
    paymentHistory: {
      findUnique: vi.fn().mockResolvedValue(null),
      findFirst: vi.fn().mockResolvedValue(null),
      findMany: vi.fn().mockResolvedValue([]),
      count: vi.fn().mockResolvedValue(0),
      create: vi.fn(),
      delete: vi.fn(),
    },
    reminder: {
      deleteMany: vi.fn(),
    },
    notificationDevice: {
      upsert: vi.fn(),
      findMany: vi.fn().mockResolvedValue([]),
      findFirst: vi.fn().mockResolvedValue(null),
      delete: vi.fn(),
      deleteMany: vi.fn(),
    },
    notificationLog: {
      findMany: vi.fn().mockResolvedValue([]),
      findUnique: vi.fn().mockResolvedValue(null),
      upsert: vi.fn(),
    },
    budget: {
      findUnique: vi.fn().mockResolvedValue(null),
      upsert: vi.fn(),
    },
  };

  function signUserToken(sub = 'supa-user-01') {
    return jwt.sign(
      { sub, email: 'aarav@subtrack.app', aud: 'authenticated' },
      jwtSecret,
      { algorithm: 'HS256', expiresIn: '1h' },
    );
  }

  beforeAll(async () => {
    process.env.NODE_ENV = 'test';
    process.env.DATABASE_URL = 'postgresql://localhost:5432/subtrack';
    process.env.SUPABASE_JWT_SECRET = jwtSecret;
    process.env.SUPABASE_JWT_AUDIENCE = 'authenticated';

    const moduleRef = await Test.createTestingModule({
      imports: [AppModule],
    })
      .overrideProvider(PrismaService)
      .useValue(mockPrisma)
      .compile();

    app = moduleRef.createNestApplication();
    app.setGlobalPrefix('api/v1');
    app.useGlobalFilters(new HttpExceptionFilter());
    app.useGlobalPipes(
      new ValidationPipe({
        whitelist: true,
        forbidNonWhitelisted: true,
        transform: true,
      }),
    );

    const swaggerConfig = new DocumentBuilder()
      .setTitle('SubTrack API')
      .setVersion('1.0.0')
      .addBearerAuth({ type: 'http', scheme: 'bearer' }, 'supabase-jwt')
      .build();
    const document = SwaggerModule.createDocument(app, swaggerConfig);
    SwaggerModule.setup('api/docs', app, document);

    await app.init();
  });

  afterAll(async () => {
    await app.close();
  });

  it('serves health and predefined service catalog publicly', async () => {
    const healthRes = await request(app.getHttpServer()).get('/api/v1/health').expect(200);
    expect(healthRes.body.status).toBe('ok');
    expect(healthRes.body.database).toBe('up');

    const catRes = await request(app.getHttpServer())
      .get('/api/v1/categories/catalog')
      .expect(200);
    expect(Array.isArray(catRes.body)).toBe(true);
    expect(catRes.body.some((item: { id: string }) => item.id === 'netflix')).toBe(true);
  });

  it('rejects unauthenticated requests to protected endpoints', async () => {
    await request(app.getHttpServer()).get('/api/v1/auth/me').expect(401);
    await request(app.getHttpServer()).get('/api/v1/subscriptions').expect(401);
  });

  it('returns authenticated user and entitlements on GET /api/v1/auth/me', async () => {
    const token = signUserToken();
    const res = await request(app.getHttpServer())
      .get('/api/v1/auth/me')
      .set('Authorization', `Bearer ${token}`)
      .expect(200);

    expect(res.body.id).toBe(mockUser.id);
    expect(res.body.entitlements.activeLimit).toBe(10);
  });

  it('rejects negative amounts and extra whitelisted fields like userId injection', async () => {
    const token = signUserToken();
    await request(app.getHttpServer())
      .post('/api/v1/subscriptions')
      .set('Authorization', `Bearer ${token}`)
      .send({
        userId: 'attacker-spoofed-id',
        serviceName: 'Netflix',
        categoryId: 'entertainment',
        amount: -50,
        billingFrequency: 'MONTHLY',
        startDate: '2026-12-01',
        nextPaymentDate: '2027-01-01',
      })
      .expect(400);
  });

  it('returns 404 when accessing a subscription not owned by authenticated user', async () => {
    const token = signUserToken();
    mockPrisma.subscription.findFirst.mockResolvedValueOnce(null);

    await request(app.getHttpServer())
      .get('/api/v1/subscriptions/33333333-3333-4333-8333-333333333333')
      .set('Authorization', `Bearer ${token}`)
      .expect(404);
  });

  it('validates UUID route parameters on GET /api/v1/subscriptions/:id', async () => {
    const token = signUserToken();
    await request(app.getHttpServer())
      .get('/api/v1/subscriptions/not-a-uuid')
      .set('Authorization', `Bearer ${token}`)
      .expect(400);
  });

  it('deletes account via DELETE /api/v1/users/account', async () => {
    const token = signUserToken();
    const res = await request(app.getHttpServer())
      .delete('/api/v1/users/account')
      .set('Authorization', `Bearer ${token}`)
      .expect(200);

    expect(res.body.deleted).toBe(true);
    expect(mockPrisma.user.delete).toHaveBeenCalledWith({
      where: { id: mockUser.id },
    });
  });

  it('lists subscriptions for authenticated user', async () => {
    const token = signUserToken();
    mockPrisma.subscription.findMany.mockResolvedValueOnce([]);
    mockPrisma.subscription.count.mockResolvedValueOnce(0);

    const res = await request(app.getHttpServer())
      .get('/api/v1/subscriptions')
      .query({ status: SubscriptionStatus.ACTIVE })
      .set('Authorization', `Bearer ${token}`)
      .expect(200);

    expect(res.body.data).toEqual([]);
    expect(res.body.meta.total).toBe(0);
  });

  it('creates, updates, and deletes a subscription for the authenticated user', async () => {
    const token = signUserToken();
    const subId = '44444444-4444-4444-8444-444444444444';
    const baseRecord = {
      id: subId,
      userId: mockUser.id,
      serviceName: 'Netflix',
      catalogId: 'netflix',
      brandColor: '#E50914',
      categoryId: '22222222-2222-4222-8222-222222222222',
      category: {
        id: '22222222-2222-4222-8222-222222222222',
        slug: 'entertainment',
        name: 'Entertainment',
        icon: 'Tv',
        color: '#6366F1',
      },
      amount: new Prisma.Decimal('649.00'),
      currency: 'INR',
      billingFrequency: BillingFrequency.MONTHLY,
      customIntervalEvery: null,
      customIntervalUnit: null,
      startDate: new Date(Date.UTC(2026, 11, 1)),
      nextPaymentDate: new Date(Date.UTC(2027, 0, 1)),
      status: SubscriptionStatus.ACTIVE,
      isTrial: false,
      trialEndDate: null,
      paymentMethodLabel: 'HDFC Card',
      notes: 'Standard plan',
      reminders: [{ id: 'rem-1', daysBefore: 3, enabled: true }],
      createdAt: new Date(),
      updatedAt: new Date(),
    };

    mockPrisma.subscription.create.mockResolvedValueOnce(baseRecord);
    const createRes = await request(app.getHttpServer())
      .post('/api/v1/subscriptions')
      .set('Authorization', `Bearer ${token}`)
      .send({
        serviceName: 'Netflix',
        catalogId: 'netflix',
        categoryId: 'entertainment',
        amount: 649,
        currency: 'INR',
        billingFrequency: BillingFrequency.MONTHLY,
        startDate: '2026-12-01',
        nextPaymentDate: '2027-01-01',
        paymentMethodLabel: 'HDFC Card',
      })
      .expect(201);

    expect(createRes.body.id).toBe(subId);
    expect(createRes.body.monthlyEquivalent).toBe(649);

    mockPrisma.subscription.findFirst.mockResolvedValueOnce(baseRecord);
    mockPrisma.subscription.update.mockResolvedValueOnce({
      ...baseRecord,
      amount: new Prisma.Decimal('799.00'),
      status: SubscriptionStatus.PAUSED,
    });

    const patchRes = await request(app.getHttpServer())
      .patch(`/api/v1/subscriptions/${subId}`)
      .set('Authorization', `Bearer ${token}`)
      .send({ amount: 799, status: SubscriptionStatus.PAUSED })
      .expect(200);

    expect(patchRes.body.amount).toBe(799);
    expect(patchRes.body.status).toBe(SubscriptionStatus.PAUSED);

    mockPrisma.subscription.findFirst.mockResolvedValueOnce({ id: subId });
    mockPrisma.subscription.delete.mockResolvedValueOnce({ id: subId });

    const delRes = await request(app.getHttpServer())
      .delete(`/api/v1/subscriptions/${subId}`)
      .set('Authorization', `Bearer ${token}`)
      .expect(200);

    expect(delRes.body.deleted).toBe(true);
  });

  it('exposes OpenAPI Swagger document at /api/docs-json', async () => {
    const swaggerRes = await request(app.getHttpServer()).get('/api/docs-json').expect(200);
    expect(swaggerRes.body.info.title).toBe('SubTrack API');
    expect(swaggerRes.body.paths['/api/v1/subscriptions']).toBeDefined();
    expect(swaggerRes.body.paths['/api/v1/billing/upcoming']).toBeDefined();
    expect(swaggerRes.body.paths['/api/v1/calendar']).toBeDefined();
    expect(swaggerRes.body.paths['/api/v1/notifications/register-device']).toBeDefined();
    expect(swaggerRes.body.paths['/api/v1/analytics/overview']).toBeDefined();
    expect(swaggerRes.body.paths['/api/v1/budget']).toBeDefined();
    expect(swaggerRes.body.paths['/api/v1/ai/chat']).toBeDefined();
    expect(swaggerRes.body.paths['/api/v1/export/subscriptions']).toBeDefined();
    expect(swaggerRes.body.components.securitySchemes['supabase-jwt']).toBeDefined();
  });

  it('handles billing upcoming, mark-paid with cycle advance, and duplicate conflict', async () => {
    const token = signUserToken();
    const subId = '55555555-5555-4555-8555-555555555555';

    mockPrisma.subscription.findMany.mockResolvedValueOnce([]);
    const upcomingRes = await request(app.getHttpServer())
      .get('/api/v1/billing/upcoming')
      .set('Authorization', `Bearer ${token}`)
      .expect(200);
    expect(upcomingRes.body.count).toBe(0);

    mockPrisma.subscription.findFirst.mockResolvedValueOnce({
      id: subId,
      userId: mockUser.id,
      amount: new Prisma.Decimal('649.00'),
      currency: 'INR',
      billingFrequency: BillingFrequency.MONTHLY,
      customIntervalEvery: null,
      customIntervalUnit: null,
      nextPaymentDate: new Date(Date.UTC(2026, 11, 3)),
    });
    mockPrisma.paymentHistory.findUnique.mockResolvedValueOnce(null);
    mockPrisma.paymentHistory.create.mockResolvedValueOnce({
      id: '66666666-6666-4666-8666-666666666666',
      subscriptionId: subId,
      amount: new Prisma.Decimal('649.00'),
      currency: 'INR',
      paidDate: new Date(Date.UTC(2026, 11, 3)),
      status: PaymentStatus.PAID,
      notes: 'Paid via UPI',
      createdAt: new Date(),
    });
    mockPrisma.subscription.update.mockResolvedValueOnce({ id: subId });

    const payRes = await request(app.getHttpServer())
      .post(`/api/v1/billing/${subId}/mark-paid`)
      .set('Authorization', `Bearer ${token}`)
      .send({ status: PaymentStatus.PAID, notes: 'Paid via UPI' })
      .expect(201);

    expect(payRes.body.nextPaymentDate).toBe('2027-01-03');
    expect(payRes.body.payment.status).toBe(PaymentStatus.PAID);

    // Duplicate record should return 409 Conflict
    mockPrisma.subscription.findFirst.mockResolvedValueOnce({
      id: subId,
      userId: mockUser.id,
      amount: new Prisma.Decimal('649.00'),
      currency: 'INR',
      billingFrequency: BillingFrequency.MONTHLY,
      nextPaymentDate: new Date(Date.UTC(2026, 11, 3)),
    });
    mockPrisma.paymentHistory.findUnique.mockResolvedValueOnce({
      id: '66666666-6666-4666-8666-666666666666',
    });

    await request(app.getHttpServer())
      .post(`/api/v1/billing/${subId}/mark-paid`)
      .set('Authorization', `Bearer ${token}`)
      .send({ status: PaymentStatus.PAID, paidDate: '2026-12-03' })
      .expect(409);
  });

  it('registers notification device, updates preferences, lists logs, and serves calendar projection', async () => {
    const token = signUserToken();
    const deviceId = '77777777-7777-4777-8777-777777777777';

    // Invalid Expo push token fails DTO validation
    await request(app.getHttpServer())
      .post('/api/v1/notifications/register-device')
      .set('Authorization', `Bearer ${token}`)
      .send({
        pushToken: 'invalid-token',
        platform: DevicePlatform.ANDROID,
      })
      .expect(400);

    mockPrisma.notificationDevice.upsert.mockResolvedValueOnce({
      id: deviceId,
      userId: mockUser.id,
      pushToken: 'ExponentPushToken[abc123456]',
      platform: DevicePlatform.ANDROID,
      deviceName: 'Pixel 9',
      timezone: 'Asia/Kolkata',
      isActive: true,
      createdAt: new Date(),
      updatedAt: new Date(),
    });

    const regRes = await request(app.getHttpServer())
      .post('/api/v1/notifications/register-device')
      .set('Authorization', `Bearer ${token}`)
      .send({
        pushToken: 'ExponentPushToken[abc123456]',
        platform: DevicePlatform.ANDROID,
        deviceName: 'Pixel 9',
        timezone: 'Asia/Kolkata',
      })
      .expect(201);

    expect(regRes.body.id).toBe(deviceId);

    mockPrisma.user.update.mockResolvedValueOnce({
      ...mockUser,
      notificationsEnabled: true,
      defaultReminderDays: [7, 1, 0],
      timezone: 'America/New_York',
    });
    mockPrisma.notificationDevice.findMany.mockResolvedValueOnce([regRes.body]);

    const prefRes = await request(app.getHttpServer())
      .patch('/api/v1/notifications/preferences')
      .set('Authorization', `Bearer ${token}`)
      .send({
        defaultReminderDays: [0, 7, 1],
        timezone: 'America/New_York',
      })
      .expect(200);

    expect(prefRes.body.defaultReminderDays).toEqual([7, 1, 0]);
    expect(prefRes.body.timezone).toBe('America/New_York');
    expect(prefRes.body.devices).toHaveLength(1);

    mockPrisma.notificationDevice.findFirst.mockResolvedValueOnce({ id: deviceId });
    mockPrisma.notificationDevice.delete.mockResolvedValueOnce({ id: deviceId });

    const delDevRes = await request(app.getHttpServer())
      .delete(`/api/v1/notifications/devices/${deviceId}`)
      .set('Authorization', `Bearer ${token}`)
      .expect(200);
    expect(delDevRes.body.deleted).toBe(true);

    mockPrisma.notificationLog.findMany.mockResolvedValueOnce([
      {
        id: 'log-1',
        subscriptionId: 'sub-1',
        status: NotificationDeliveryStatus.SENT,
        scheduledAt: new Date(),
        sentAt: new Date(),
      },
    ]);
    const logsRes = await request(app.getHttpServer())
      .get('/api/v1/notifications/logs')
      .set('Authorization', `Bearer ${token}`)
      .expect(200);
    expect(logsRes.body).toHaveLength(1);

    mockPrisma.subscription.findMany.mockResolvedValueOnce([
      {
        id: '88888888-8888-4888-8888-888888888888',
        userId: mockUser.id,
        serviceName: 'Spotify',
        catalogId: 'spotify',
        brandColor: '#1DB954',
        category: {
          id: 'cat-1',
          slug: 'music',
          name: 'Music',
          color: '#10B981',
        },
        amount: new Prisma.Decimal('119.00'),
        currency: 'INR',
        billingFrequency: BillingFrequency.MONTHLY,
        customIntervalEvery: null,
        customIntervalUnit: null,
        nextPaymentDate: new Date(Date.UTC(2026, 11, 14)),
        status: SubscriptionStatus.ACTIVE,
        isTrial: false,
        trialEndDate: null,
      },
    ]);

    const calRes = await request(app.getHttpServer())
      .get('/api/v1/calendar')
      .query({ year: 2027, month: 2 })
      .set('Authorization', `Bearer ${token}`)
      .expect(200);

    expect(calRes.body.year).toBe(2027);
    expect(calRes.body.month).toBe(2);
    expect(calRes.body.monthExpectedTotal).toBe(119);
    expect(calRes.body.items[0].date).toBe('2027-02-14');
  });

  it('serves Phase 5 budget, analytics, CSV export, and grounded AI assistant endpoints', async () => {
    const token = signUserToken();

    mockPrisma.budget.findUnique.mockResolvedValue(null);
    mockPrisma.subscription.findMany.mockResolvedValue([
      {
        id: '99999999-9999-4999-8999-999999999999',
        userId: mockUser.id,
        serviceName: 'Netflix',
        catalogId: 'netflix',
        brandColor: '#E50914',
        amount: new Prisma.Decimal('649.00'),
        currency: 'INR',
        billingFrequency: BillingFrequency.MONTHLY,
        customIntervalEvery: null,
        customIntervalUnit: null,
        startDate: new Date(Date.UTC(2026, 0, 1)),
        nextPaymentDate: new Date(Date.UTC(2026, 11, 10)),
        status: SubscriptionStatus.ACTIVE,
        isTrial: false,
        trialEndDate: null,
        paymentMethodLabel: 'HDFC Card',
        notes: 'Standard',
        category: {
          id: 'cat-ent',
          slug: 'entertainment',
          name: 'Entertainment',
          color: '#6366F1',
        },
      },
    ]);

    mockPrisma.budget.upsert.mockResolvedValueOnce({
      userId: mockUser.id,
      monthlyLimit: new Prisma.Decimal('2000.00'),
      currency: 'INR',
      warningThresholdPct: 70,
      criticalThresholdPct: 90,
    });

    const budgetRes = await request(app.getHttpServer())
      .post('/api/v1/budget')
      .set('Authorization', `Bearer ${token}`)
      .send({
        monthlyLimit: 2000,
        warningThresholdPct: 70,
        criticalThresholdPct: 90,
      })
      .expect(200);

    expect(budgetRes.body.monthlySpending).toBe(649);
    expect(budgetRes.body.monthlyLimit).toBe(2000);
    expect(budgetRes.body.status).toBe('healthy');

    const overviewRes = await request(app.getHttpServer())
      .get('/api/v1/analytics/overview')
      .query({ range: 'year' })
      .set('Authorization', `Bearer ${token}`)
      .expect(200);

    expect(overviewRes.body.monthlySpending).toBe(649);
    expect(overviewRes.body.periodEstimate).toBe(7788);

    const trendRes = await request(app.getHttpServer())
      .get('/api/v1/analytics/trends')
      .query({ months: 3 })
      .set('Authorization', `Bearer ${token}`)
      .expect(200);

    expect(trendRes.body.points).toHaveLength(3);

    const exportSubsRes = await request(app.getHttpServer())
      .get('/api/v1/export/subscriptions')
      .set('Authorization', `Bearer ${token}`)
      .expect(200);

    expect(exportSubsRes.headers['content-type']).toContain('text/csv');
    expect(exportSubsRes.text).toContain('Netflix,Entertainment,649.00,INR');

    const aiStatusRes = await request(app.getHttpServer())
      .get('/api/v1/ai/status')
      .set('Authorization', `Bearer ${token}`)
      .expect(200);
    expect(aiStatusRes.body.scope).toBe('subtrack_account_only');

    const aiChatRes = await request(app.getHttpServer())
      .post('/api/v1/ai/chat')
      .set('Authorization', `Bearer ${token}`)
      .send({ message: 'How much am I spending monthly?' })
      .expect(200);

    expect(aiChatRes.body.mode).toBe('grounded_fallback');
    expect(aiChatRes.body.reply).toContain('649');
  });
});
