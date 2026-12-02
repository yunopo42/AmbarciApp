import type { RegisterPushTokenInput } from '@ambarci/shared';
import { ApiProperty } from '@nestjs/swagger';

// Swagger için sınıf karşılığı; alanlar packages/shared/src/notifications.ts ile aynı kalmak zorunda (implements).

export class PushTokenDto implements RegisterPushTokenInput {
  @ApiProperty({
    maxLength: 200,
    example: 'ExponentPushToken[xxxxxxxxxxxxxxxxxxxxxx]',
    description: "Cihazın Expo bildirim token'ı (expo-notifications, getExpoPushTokenAsync).",
  })
  token!: string;
}
