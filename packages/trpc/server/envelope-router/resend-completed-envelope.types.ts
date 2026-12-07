import { z } from 'zod';

import { ZSuccessResponseSchema } from '../schema';
import type { TrpcRouteMeta } from '../trpc';

export const resendCompletedEnvelopeMeta: TrpcRouteMeta = {
  openapi: {
    method: 'POST',
    path: '/envelope/resend-completed',
    summary: 'Send a completed envelope again',
    description:
      'Email a completed envelope again, with its signed PDF, to the provided recipients: the same email they got when it was completed.',
    tags: ['Envelope'],
  },
};

export const ZResendCompletedEnvelopeRequestSchema = z.object({
  envelopeId: z.string(),
  recipients: z.array(z.number()).min(1).describe('The IDs of the recipients to send the completed envelope to.'),
});

export const ZResendCompletedEnvelopeResponseSchema = ZSuccessResponseSchema.extend({
  id: z.string().describe('The ID of the envelope that was sent again.'),
});

export type TResendCompletedEnvelopeRequest = z.infer<typeof ZResendCompletedEnvelopeRequestSchema>;
export type TResendCompletedEnvelopeResponse = z.infer<typeof ZResendCompletedEnvelopeResponseSchema>;
