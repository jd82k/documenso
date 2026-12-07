import { prisma } from '@documenso/prisma';
import { DocumentStatus, EnvelopeType } from '@prisma/client';

import { AppError, AppErrorCode } from '../../errors/app-error';
import { jobs } from '../../jobs/client';
import type { ApiRequestMetadata } from '../../universal/extract-request-metadata';
import type { EnvelopeIdOptions } from '../../utils/envelope';
import { isRecipientEmailValidForSending } from '../../utils/recipients';
import { getEmailContext } from '../email/get-email-context';
import { getEnvelopeWhereInput } from '../envelope/get-envelope-by-id';
import { assertOrganisationRatesAndLimits } from '../rate-limit/assert-organisation-rates-and-limits';
import { assertUserNotDisabled } from '../user/assert-user-not-disabled';

export type ResendCompletedDocumentOptions = {
  id: EnvelopeIdOptions;
  userId: number;
  teamId: number;
  recipients: number[];
  requestMetadata: ApiRequestMetadata;
};

/**
 * Emails the completed document again, with its signed PDF, to these recipients: the same email
 * they got when it was completed. Only for a completed document that is not deleted.
 */
export const resendCompletedDocument = async ({
  id,
  userId,
  teamId,
  recipients,
  requestMetadata,
}: ResendCompletedDocumentOptions) => {
  const user = await prisma.user.findFirstOrThrow({
    where: { id: userId },
    select: {
      id: true,
      email: true,
      name: true,
      disabled: true,
    },
  });

  assertUserNotDisabled(user);

  const { envelopeWhereInput } = await getEnvelopeWhereInput({
    id,
    type: EnvelopeType.DOCUMENT,
    userId,
    teamId,
  });

  const envelope = await prisma.envelope.findUnique({
    where: envelopeWhereInput,
    include: {
      recipients: true,
      documentMeta: true,
      user: { select: { disabled: true } },
    },
  });

  if (!envelope || envelope.deletedAt) {
    throw new AppError(AppErrorCode.NOT_FOUND, {
      message: 'Document not found',
    });
  }

  if (envelope.status !== DocumentStatus.COMPLETED) {
    throw new AppError(AppErrorCode.INVALID_REQUEST, {
      message: 'Only a completed document can be sent again',
      statusCode: 400,
    });
  }

  const recipientIds = [...new Set(recipients)];

  for (const recipientId of recipientIds) {
    const recipient = envelope.recipients.find((item) => item.id === recipientId);

    if (!recipient) {
      throw new AppError(AppErrorCode.INVALID_REQUEST, {
        message: `Recipient ${recipientId} is not a recipient of this document`,
        statusCode: 400,
      });
    }

    if (!isRecipientEmailValidForSending(recipient)) {
      throw new AppError(AppErrorCode.INVALID_REQUEST, {
        message: `Recipient ${recipientId} has no email address to send to`,
        statusCode: 400,
      });
    }
  }

  const { emailsDisabled, organisationId, claims } = await getEmailContext({
    emailType: 'RECIPIENT',
    source: {
      type: 'team',
      teamId: envelope.teamId,
    },
    meta: envelope.documentMeta,
  });

  // The email job sends nothing in these cases, so say so rather than seem to send.
  if (emailsDisabled || envelope.user.disabled) {
    throw new AppError(AppErrorCode.INVALID_REQUEST, {
      message: 'Emails cannot be sent for this document',
      statusCode: 400,
    });
  }

  await assertOrganisationRatesAndLimits({
    organisationId,
    organisationClaim: claims,
    count: recipientIds.length,
    type: 'email',
  });

  await jobs.triggerJob({
    name: 'send.document.completed.emails',
    payload: {
      envelopeId: envelope.id,
      requestMetadata: requestMetadata.requestMetadata,
      resend: {
        recipientIds,
        // With a team API token, the team rather than whoever made the token.
        user: requestMetadata.auditUser ?? { id: user.id, name: user.name, email: user.email },
      },
    },
  });

  return envelope;
};
