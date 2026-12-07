import { getServerLimits } from '@documenso/ee/server-only/limits/server';
import { AppError, AppErrorCode } from '@documenso/lib/errors/app-error';
import { createEnvelopeSignedOnPaper } from '@documenso/lib/server-only/envelope/create-envelope-signed-on-paper';

import { authenticatedProcedure } from '../trpc';
import {
  createEnvelopeSignedOnPaperMeta,
  ZCreateEnvelopeSignedOnPaperRequestSchema,
  ZCreateEnvelopeSignedOnPaperResponseSchema,
} from './create-envelope-signed-on-paper.types';

export const createEnvelopeSignedOnPaperRoute = authenticatedProcedure
  .meta(createEnvelopeSignedOnPaperMeta)
  .input(ZCreateEnvelopeSignedOnPaperRequestSchema)
  .output(ZCreateEnvelopeSignedOnPaperResponseSchema)
  .mutation(async ({ input, ctx }) => {
    // For integrations only: in the app, documents are signed in Documenso.
    if (ctx.metadata.auth !== 'api') {
      throw new AppError(AppErrorCode.UNAUTHORIZED, {
        message: 'Documents signed on paper can only be recorded with an API token',
      });
    }

    const { payload, file } = input;

    ctx.logger.info({
      input: {
        externalId: payload.externalId,
      },
    });

    return await createEnvelopeSignedOnPaper({
      userId: ctx.user.id,
      teamId: ctx.teamId,
      title: payload.title,
      externalId: payload.externalId,
      signedOn: payload.signedOn,
      recordedBy: payload.recordedBy,
      recipients: payload.recipients,
      file,
      assertCanCreate: async () => {
        const { remaining } = await getServerLimits({
          userId: ctx.user.id,
          teamId: ctx.teamId,
        });

        if (remaining.documents <= 0) {
          throw new AppError(AppErrorCode.LIMIT_EXCEEDED, {
            message: 'You have reached your document limit for this month. Please upgrade your plan.',
            statusCode: 400,
          });
        }
      },
      requestMetadata: ctx.metadata,
    });
  });
