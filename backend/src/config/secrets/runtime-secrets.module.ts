import { Module } from '@nestjs/common';
import { RuntimeSecrets } from './runtime-secrets';

@Module({
  providers: [
    {
      provide: RuntimeSecrets,
      useFactory: () => new RuntimeSecrets(),
    },
  ],
  exports: [RuntimeSecrets],
})
export class RuntimeSecretsModule {}
