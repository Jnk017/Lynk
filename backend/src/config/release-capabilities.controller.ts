import { Controller, Get, Header } from '@nestjs/common';
import { releasePolicy } from './release-policy';

@Controller('capabilities')
export class ReleaseCapabilitiesController {
  @Get()
  @Header('Cache-Control', 'no-store')
  getCapabilities() {
    const policy = releasePolicy();

    return {
      releaseStage: policy.stage,
      features: {
        realPayments: policy.realPayments,
        pawapay: policy.pawapay,
        binancePay: policy.binancePay,
        piNetwork: policy.piNetwork,
        openai: policy.openai,
        paidSubscriptions: policy.realPayments,
        giftPurchases: policy.realPayments,
        staking: policy.realPayments,
        marriageStake: policy.realPayments,
        founderRewards: policy.realPayments,
      },
      moderationMode: policy.openai ? 'automated' : 'manual',
    };
  }
}
