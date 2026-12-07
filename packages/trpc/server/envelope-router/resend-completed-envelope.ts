import { resendCompletedDocument } from '@documenso/lib/server-only/document/resend-completed-document';

import { authenticatedProcedure } from '../trpc';
import {
  resendCompletedEnvelopeMeta,
  ZResendCompletedEnvelopeRequestSchema,
  ZResendCompletedEnvelopeResponseSchema,
} from './resend-completed-envelope.types';

export const resendCompletedEnvelopeRoute = authenticatedProcedure
  .meta(resendCompletedEnvelopeMeta)
  .input(ZResendCompletedEnvelopeRequestSchema)
  .output(ZResendCompletedEnvelopeResponseSchema)
  .mutation(async ({ input, ctx }) => {
    const { envelopeId, recipients } = input;

    ctx.logger.info({
      input: {
        envelopeId,
        recipients,
      },
    });

    const envelope = await resendCompletedDocument({
      userId: ctx.user.id,
      teamId: ctx.teamId,
      id: {
        type: 'envelopeId',
        id: envelopeId,
      },
      recipients,
      requestMetadata: ctx.metadata,
    });

    return {
      success: true,
      id: envelope.id,
    };
  });
