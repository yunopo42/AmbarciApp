import { ACCOUNT_DELETION_CONFIRMATION } from '@ambarci/shared';
import type { DeleteAccountInput } from '@ambarci/shared';
import { ApiProperty } from '@nestjs/swagger';

// Swagger için sınıf karşılığı; alanlar packages/shared/src/auth.ts ile aynı kalmak zorunda (implements).

export class DeleteAccountDto implements DeleteAccountInput {
  @ApiProperty({ enum: [ACCOUNT_DELETION_CONFIRMATION], description: 'Kullanıcının yazdığı onay metni.' })
  confirmation!: typeof ACCOUNT_DELETION_CONFIRMATION;
}
