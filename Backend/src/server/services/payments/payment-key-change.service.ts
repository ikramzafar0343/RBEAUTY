import type { AuditActor } from "@/server/database/repositories/audit/admin-audit.repository";
import { paymentRepository } from "@/server/database/repositories/payment/payment.repository";
import { paymentSettingsRepository } from "@/server/database/repositories/payment/payment-settings.repository";
import { type PaymentKeysInput, planKeyChange } from "@/server/services/payments/payment-keys";
import { type PaymentSettingsView, savePaymentSettings } from "@/server/services/payments/payment-settings.service";
import { assertNothingUnsettled, settleBeforeKeyChange } from "@/server/services/payments/settle-before-key-change";

/**
 * Saves any provided key. A different secret key needs a new test and a new webhook, and is refused
 * while payments or refunds still depend on the old one (`confirmOpenPayments`: see settleBeforeKeyChange).
 */
export async function savePaymentKeys(
  actor: AuditActor,
  input: PaymentKeysInput & { version: number; confirmOpenPayments?: boolean | undefined },
): Promise<PaymentSettingsView> {
  const { patch, notices, secretChanged, oldSecretKey } = planKeyChange(await paymentSettingsRepository.get(), input);
  const unreachable = secretChanged ? await settleBeforeKeyChange(oldSecretKey, input.confirmOpenPayments ?? false) : null;
  const view = await savePaymentSettings(
    actor,
    input.version,
    "payments.keys_saved",
    patch,
    secretChanged
      ? async (client) => {
          if (unreachable) {
            await assertNothingUnsettled(unreachable, client);
          }
          await paymentRepository.recheckNotFound(client);
        }
      : undefined,
  );
  return { ...view, notices };
}
