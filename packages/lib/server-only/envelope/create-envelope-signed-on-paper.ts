import { prisma } from '@documenso/prisma';
import type { Prisma } from '@prisma/client';
import { DocumentStatus, EnvelopeType, RecipientRole, SigningStatus } from '@prisma/client';

import { IS_INSTANCE_CSC_MODE } from '../../constants/app';
import { AppError, AppErrorCode } from '../../errors/app-error';
import { jobs } from '../../jobs/client';
import { DOCUMENT_AUDIT_LOG_TYPE } from '../../types/document-audit-logs';
import type { ApiRequestMetadata } from '../../universal/extract-request-metadata';
import { putPdfFileServerSide } from '../../universal/upload/put-file.server';
import { createDocumentAuditLogData } from '../../utils/document-audit-logs';
import { mapSecondaryIdToDocumentId } from '../../utils/envelope';
import { deleteUnusedDocumentData, findEnvelopeDocumentDataIds } from '../document-data/delete-unused-document-data';
import { normalizePdf } from '../pdf/normalize-pdf';
import { createEnvelope } from './create-envelope';

export type CreateEnvelopeSignedOnPaperOptions = {
  userId: number;
  teamId: number;
  title: string;
  /**
   * Identifies the record in the caller's system. Asking again with the same one returns the
   * document made the first time, so a caller that did not hear back can ask again.
   */
  externalId: string;
  /** The day the paper was signed, as YYYY-MM-DD. */
  signedOn: string;
  /** Who recorded it, by name, shown in the audit log. */
  recordedBy: string;
  recipients: { name: string; email: string }[];
  /** The scan of the signed paper. */
  file: { name: string; arrayBuffer: () => Promise<ArrayBuffer> };
  /** Throws when the team may not make another document; not asked when the record exists. */
  assertCanCreate: () => Promise<void>;
  requestMetadata: ApiRequestMetadata;
};

const DATE_PATTERN = /^\d{4}-\d{2}-\d{2}$/;

/**
 * The day as a time: noon UTC, which is the same day in every time zone from UTC-11 to UTC+11.
 * Null when it is not a real day.
 */
export const signedOnToDate = (signedOn: string): Date | null => {
  if (!DATE_PATTERN.test(signedOn)) {
    return null;
  }

  const date = new Date(`${signedOn}T12:00:00.000Z`);

  return Number.isNaN(date.getTime()) || date.toISOString().slice(0, 10) !== signedOn ? null : date;
};

/**
 * Records a document signed on paper: a completed document whose PDF is the scan, with no fields,
 * every recipient a signer who signed on that day. Nobody is emailed. It is sealed like any other
 * completed document, without the signing certificate and audit log pages, which describe signing
 * in Documenso.
 */
export const createEnvelopeSignedOnPaper = async ({
  userId,
  teamId,
  title,
  externalId,
  signedOn,
  recordedBy,
  recipients,
  file,
  assertCanCreate,
  requestMetadata,
}: CreateEnvelopeSignedOnPaperOptions) => {
  if (IS_INSTANCE_CSC_MODE()) {
    throw new AppError(AppErrorCode.NOT_SETUP, {
      message: 'Documents signed on paper cannot be recorded when signing goes through a trust service provider',
    });
  }

  const signedAt = signedOnToDate(signedOn);

  if (!signedAt) {
    throw new AppError(AppErrorCode.INVALID_BODY, {
      message: 'signedOn must be a day, as YYYY-MM-DD',
    });
  }

  // A day after today in UTC is still today somewhere.
  if (signedAt.getTime() > Date.now() + 24 * 60 * 60 * 1000) {
    throw new AppError(AppErrorCode.INVALID_BODY, {
      message: 'signedOn cannot be in the future',
    });
  }

  const existing = await finishExistingRecord({ teamId, externalId, requestMetadata });

  if (existing) {
    return existing;
  }

  const bytes = Buffer.from(await file.arrayBuffer());

  if (bytes.subarray(0, 5).toString('latin1') !== '%PDF-') {
    throw new AppError('INVALID_DOCUMENT_FILE', {
      message: 'The scan must be a PDF',
    });
  }

  await assertCanCreate();

  const { pdf } = await normalizePdf(bytes, { flattenForm: true });

  const { documentData } = await putPdfFileServerSide({
    name: file.name,
    type: 'application/pdf',
    arrayBuffer: async () => Promise.resolve(pdf),
  });

  // Made without the external ID, which it gets below only once it is signed, so that a document
  // left half made by a failure is never taken for the record.
  let envelope: Awaited<ReturnType<typeof createEnvelope>>;

  try {
    envelope = await createEnvelope({
      userId,
      teamId,
      internalVersion: 2,
      data: {
        type: EnvelopeType.DOCUMENT,
        title,
        envelopeItems: [{ title: file.name, documentDataId: documentData.id }],
        recipients: recipients.map((recipient) => ({
          name: recipient.name,
          email: recipient.email,
          role: RecipientRole.SIGNER,
        })),
      },
      requestMetadata,
      bypassDefaultRecipients: true,
    });
  } catch (error) {
    await prisma.$transaction(async (tx) => await deleteUnusedDocumentData(tx, [documentData.id]));

    throw error;
  }

  let recordedMeanwhile: { id: string } | null = null;

  try {
    recordedMeanwhile = await prisma.$transaction(async (tx) => {
      // One request at a time per external ID: another one may have recorded it since we looked.
      await tx.$executeRaw`SELECT pg_advisory_xact_lock(hashtextextended(${`signed-on-paper:${teamId}:${externalId}`}, 0))`;

      const other = await findRecord(tx, { teamId, externalId });

      if (other) {
        return { id: other.id };
      }

      await tx.recipient.updateMany({
        where: { envelopeId: envelope.id },
        data: {
          signingStatus: SigningStatus.SIGNED,
          signedAt,
        },
      });

      await tx.envelope.update({
        where: { id: envelope.id },
        data: { status: DocumentStatus.PENDING, externalId },
      });

      await tx.documentAuditLog.create({
        data: createDocumentAuditLogData({
          type: DOCUMENT_AUDIT_LOG_TYPE.DOCUMENT_SIGNED_ON_PAPER,
          envelopeId: envelope.id,
          metadata: requestMetadata,
          data: { signedOn, recordedBy },
        }),
      });

      return null;
    });
  } catch (error) {
    await discardEnvelope(envelope.id);

    throw error;
  }

  if (recordedMeanwhile) {
    await discardEnvelope(envelope.id);

    return { id: recordedMeanwhile.id, created: false };
  }

  await sealRecord(envelope.secondaryId, requestMetadata);

  return { id: envelope.id, created: true };
};

const RESEAL_AFTER_MS = 10 * 60 * 1000;

/** A document recorded as signed on paper with this external ID in the team, if any. */
const findRecord = async (
  tx: Prisma.TransactionClient,
  { teamId, externalId }: { teamId: number; externalId: string },
) =>
  await tx.envelope.findFirst({
    where: {
      type: EnvelopeType.DOCUMENT,
      teamId,
      externalId,
      deletedAt: null,
      auditLogs: { some: { type: DOCUMENT_AUDIT_LOG_TYPE.DOCUMENT_SIGNED_ON_PAPER } },
    },
    orderBy: { createdAt: 'asc' },
    select: { id: true, secondaryId: true, status: true, updatedAt: true },
  });

/**
 * The record made by an earlier request with the same external ID. One recorded a while ago and
 * still not sealed is sealed now, so asking again finishes it.
 */
const finishExistingRecord = async ({
  teamId,
  externalId,
  requestMetadata,
}: {
  teamId: number;
  externalId: string;
  requestMetadata: ApiRequestMetadata;
}) => {
  const record = await findRecord(prisma, { teamId, externalId });

  if (!record) {
    return null;
  }

  // Sealing takes seconds: one still waiting after a while was never started or gave up.
  if (record.status === DocumentStatus.PENDING && record.updatedAt.getTime() < Date.now() - RESEAL_AFTER_MS) {
    await sealRecord(record.secondaryId, requestMetadata);
  }

  return { id: record.id, created: false };
};

const sealRecord = async (secondaryId: string, requestMetadata: ApiRequestMetadata) => {
  await jobs.triggerJob({
    name: 'internal.seal-document',
    payload: {
      documentId: mapSecondaryIdToDocumentId(secondaryId),
      sendEmail: false,
      requestMetadata: requestMetadata.requestMetadata,
    },
  });
};

/** Deletes a document this request made and did not record, and its PDF. */
const discardEnvelope = async (envelopeId: string) => {
  await prisma.$transaction(async (tx) => {
    const documentDataIds = await findEnvelopeDocumentDataIds(tx, { id: envelopeId });

    await tx.envelope.delete({ where: { id: envelopeId } });

    await deleteUnusedDocumentData(tx, documentDataIds);
  });
};

/** Whether the envelope was recorded as signed on paper (createEnvelopeSignedOnPaper). */
export const isEnvelopeSignedOnPaper = async (envelopeId: string) => {
  const recorded = await prisma.documentAuditLog.findFirst({
    where: {
      envelopeId,
      type: DOCUMENT_AUDIT_LOG_TYPE.DOCUMENT_SIGNED_ON_PAPER,
    },
    select: { id: true },
  });

  return recorded !== null;
};
