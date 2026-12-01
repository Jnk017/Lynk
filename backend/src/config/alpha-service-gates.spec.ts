jest.mock('uuid', () => ({
  v4: () => '00000000-0000-4000-8000-000000000001',
}));

import { ConfigService } from '@nestjs/config';
import { Repository } from 'typeorm';
import { User } from '../modules/user/entities/user.entity';
import { AuthService } from '../modules/auth/auth.service';
import { PaymentService } from '../modules/payment/payment.service';
import { PawapayPaymentProviderStub } from '../modules/payment/providers/pawapay-payment-provider.stub';
import { BinancePayPaymentProviderStub } from '../modules/payment/providers/binance-pay-payment-provider.stub';
import { PiPaymentProvider } from '../modules/payment/providers/pi-payment.provider';
import { PiApiService } from '../modules/pi/services/pi-api.service';
import { PiAuthService } from '../modules/pi/services/pi-auth.service';
import { PiPaymentService } from '../modules/pi/services/pi-payment.service';
import { PiIncompletePaymentService } from '../modules/pi/services/pi-incomplete-payment.service';
import { SubscriptionService } from '../modules/subscription/subscription.service';
import { GiftService } from '../modules/gift/gift.service';
import { StakingService } from '../modules/staking/staking.service';
import { MarriageService } from '../modules/marriage/marriage.service';
import { FounderService } from '../modules/founder/founder.service';
import { MatchmakingService } from '../modules/matchmaking/matchmaking.service';
import { ReferralService } from '../modules/referral/referral.service';
import { AiService } from '../modules/ai/ai.service';

function invoke(prototype: object, method: string): Promise<unknown> {
  return Promise.resolve().then(() => {
    const operation: unknown = Reflect.get(prototype, method);
    if (typeof operation !== 'function') {
      throw new Error('Missing service method');
    }
    const result: unknown = Reflect.apply(operation, {}, []);
    return result;
  });
}

describe('Alpha business service isolation', () => {
  const original = process.env;

  beforeEach(() => {
    process.env = { LYNK_RELEASE_STAGE: 'alpha' };
  });

  afterEach(() => {
    process.env = original;
  });

  const cases: Array<[string, object, string]> = [
    ['AuthService.loginWithPi', AuthService.prototype, 'loginWithPi'],
    [
      'PaymentService.createProviderPayment',
      PaymentService.prototype,
      'createProviderPayment',
    ],
    [
      'PaymentService.handleProviderWebhook',
      PaymentService.prototype,
      'handleProviderWebhook',
    ],
    [
      'PaymentService.verifyAndCreditPiPayment',
      PaymentService.prototype,
      'verifyAndCreditPiPayment',
    ],
    [
      'PaymentService.getCompletedTransactionForUse',
      PaymentService.prototype,
      'getCompletedTransactionForUse',
    ],
    [
      'PaymentService.markTransactionConsumed',
      PaymentService.prototype,
      'markTransactionConsumed',
    ],
    [
      'PaymentService.transitionTransactionStatus',
      PaymentService.prototype,
      'transitionTransactionStatus',
    ],
    [
      'PawapayPaymentProviderStub.createPayment',
      PawapayPaymentProviderStub.prototype,
      'createPayment',
    ],
    [
      'PawapayPaymentProviderStub.verifyPayment',
      PawapayPaymentProviderStub.prototype,
      'verifyPayment',
    ],
    [
      'PawapayPaymentProviderStub.verifyWebhookSignature',
      PawapayPaymentProviderStub.prototype,
      'verifyWebhookSignature',
    ],
    [
      'PawapayPaymentProviderStub.handleWebhook',
      PawapayPaymentProviderStub.prototype,
      'handleWebhook',
    ],
    [
      'BinancePayPaymentProviderStub.createPayment',
      BinancePayPaymentProviderStub.prototype,
      'createPayment',
    ],
    [
      'BinancePayPaymentProviderStub.createOrder',
      BinancePayPaymentProviderStub.prototype,
      'createOrder',
    ],
    [
      'BinancePayPaymentProviderStub.queryOrder',
      BinancePayPaymentProviderStub.prototype,
      'queryOrder',
    ],
    [
      'BinancePayPaymentProviderStub.verifyPayment',
      BinancePayPaymentProviderStub.prototype,
      'verifyPayment',
    ],
    [
      'BinancePayPaymentProviderStub.verifyOrder',
      BinancePayPaymentProviderStub.prototype,
      'verifyOrder',
    ],
    [
      'BinancePayPaymentProviderStub.verifyWebhookSignature',
      BinancePayPaymentProviderStub.prototype,
      'verifyWebhookSignature',
    ],
    [
      'BinancePayPaymentProviderStub.handleWebhook',
      BinancePayPaymentProviderStub.prototype,
      'handleWebhook',
    ],
    [
      'PiPaymentProvider.createPayment',
      PiPaymentProvider.prototype,
      'createPayment',
    ],
    [
      'PiPaymentProvider.verifyPayment',
      PiPaymentProvider.prototype,
      'verifyPayment',
    ],
    [
      'PiPaymentProvider.handleWebhook',
      PiPaymentProvider.prototype,
      'handleWebhook',
    ],
    [
      'PiApiService.verifyAccessTokenWithMe',
      PiApiService.prototype,
      'verifyAccessTokenWithMe',
    ],
    ['PiApiService.approvePayment', PiApiService.prototype, 'approvePayment'],
    ['PiApiService.completePayment', PiApiService.prototype, 'completePayment'],
    ['PiApiService.getPayment', PiApiService.prototype, 'getPayment'],
    ['PiApiService.cancelPayment', PiApiService.prototype, 'cancelPayment'],
    ['PiAuthService.login', PiAuthService.prototype, 'login'],
    ['PiPaymentService.approve', PiPaymentService.prototype, 'approve'],
    ['PiPaymentService.complete', PiPaymentService.prototype, 'complete'],
    ['PiPaymentService.cancel', PiPaymentService.prototype, 'cancel'],
    ['PiPaymentService.error', PiPaymentService.prototype, 'error'],
    [
      'PiIncompletePaymentService.recover',
      PiIncompletePaymentService.prototype,
      'recover',
    ],
    [
      'SubscriptionService.subscribeToPlan',
      SubscriptionService.prototype,
      'subscribeToPlan',
    ],
    ['GiftService.sendGift', GiftService.prototype, 'sendGift'],
    ['StakingService.createStake', StakingService.prototype, 'createStake'],
    [
      'StakingService.confirmAttendance',
      StakingService.prototype,
      'confirmAttendance',
    ],
    [
      'MarriageService.initiateStake',
      MarriageService.prototype,
      'initiateStake',
    ],
    ['MarriageService.submitProof', MarriageService.prototype, 'submitProof'],
    ['MarriageService.releaseStake', MarriageService.prototype, 'releaseStake'],
    [
      'FounderService.allocateFounderSlot',
      FounderService.prototype,
      'allocateFounderSlot',
    ],
    [
      'FounderService.allocateFounderSlotWithManager',
      FounderService.prototype,
      'allocateFounderSlotWithManager',
    ],
    [
      'MatchmakingService.startMatchmakingSession',
      MatchmakingService.prototype,
      'startMatchmakingSession',
    ],
    [
      'MatchmakingService.dropSessionProfile',
      MatchmakingService.prototype,
      'dropSessionProfile',
    ],
    [
      'MatchmakingService.makeFinalChoice',
      MatchmakingService.prototype,
      'makeFinalChoice',
    ],
    [
      'ReferralService.distributeMonthlyDividends',
      ReferralService.prototype,
      'distributeMonthlyDividends',
    ],
    [
      'AiService.generateBioSuggestion',
      AiService.prototype,
      'generateBioSuggestion',
    ],
    ['AiService.moderateContent', AiService.prototype, 'moderateContent'],
  ];

  it.each(cases)(
    'blocks %s before accessing dependencies',
    async (_label, prototype, method) => {
      await expect(invoke(prototype, method)).rejects.toMatchObject({
        status: 503,
      });
    },
  );

  it('skips monthly distributions before accessing dependencies', async () => {
    await expect(
      invoke(ReferralService.prototype, 'distributeMonthlyDividendsCron'),
    ).resolves.toBeUndefined();
  });

  it('skips expired staking settlement before accessing dependencies', async () => {
    await expect(
      invoke(StakingService.prototype, 'resolveExpiredContracts'),
    ).resolves.toBeUndefined();
  });

  it('provides static ice breakers without OpenAI or database access', async () => {
    const service = new AiService(new ConfigService(), {} as Repository<User>);
    await expect(service.generateIceBreakers('a', 'b')).resolves.toHaveLength(
      3,
    );
    expect(Reflect.get(service, 'openai')).toBeUndefined();
  });
});
