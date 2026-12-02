-- Push bildirimleri (#106). push_tokens: cihaz token'ı şirket üyeliğine bağlı (şirket + kullanıcı); yalnızca sahibi
-- okuyabilir, yazma yalnızca API'den. outbox_events.available_at: worker hata veren olayı artan beklemeyle yeniden
-- dener; mevcut satırlar migration anına göre dolar. pg-boss kendi şemasını (pgboss) uygulama açılırken kurar, bu
-- migration'da değildir (docs/bildirimler.md).
CREATE TABLE "push_tokens" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"organization_id" uuid NOT NULL,
	"user_id" uuid NOT NULL,
	"token" text NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "push_tokens_org_token_key" UNIQUE("organization_id","token"),
	CONSTRAINT "push_tokens_token_format" CHECK ("push_tokens"."token" ~ '^Expo(nent)?PushToken\[[^]]+\]$' and char_length("push_tokens"."token") <= 200)
);
--> statement-breakpoint
ALTER TABLE "push_tokens" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
ALTER TABLE "outbox_events" ADD COLUMN "available_at" timestamp with time zone DEFAULT now() NOT NULL;--> statement-breakpoint
ALTER TABLE "push_tokens" ADD CONSTRAINT "push_tokens_organization_id_organizations_id_fk" FOREIGN KEY ("organization_id") REFERENCES "public"."organizations"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "push_tokens" ADD CONSTRAINT "push_tokens_membership_fkey" FOREIGN KEY ("organization_id","user_id") REFERENCES "public"."organization_users"("organization_id","user_id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "push_tokens_org_user_idx" ON "push_tokens" USING btree ("organization_id","user_id");--> statement-breakpoint
CREATE INDEX "push_tokens_user_token_idx" ON "push_tokens" USING btree ("user_id","token");--> statement-breakpoint
CREATE POLICY "push_tokens_select_owner" ON "push_tokens" AS PERMISSIVE FOR SELECT TO "authenticated" USING ("push_tokens"."user_id" = (select auth.uid()) and "push_tokens"."organization_id" in (select private.user_organization_ids()));