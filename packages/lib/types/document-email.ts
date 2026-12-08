import type { DocumentMeta } from '@prisma/client';
import { DocumentDistributionMethod } from '@prisma/client';
import { z } from 'zod';

export enum DocumentEmailEvents {
  RecipientSigningRequest = 'recipientSigningRequest',
  RecipientRemoved = 'recipientRemoved',
  RecipientSigned = 'recipientSigned',
  DocumentPending = 'documentPending',
  DocumentCompleted = 'documentCompleted',
  DocumentDeleted = 'documentDeleted',
  RecipientRejected = 'recipientRejected',
  OwnerDocumentCompleted = 'ownerDocumentCompleted',
  OwnerRecipientExpired = 'ownerRecipientExpired',
  OwnerDocumentCreated = 'ownerDocumentCreated',
  OwnerDocumentRejected = 'ownerDocumentRejected',
}

export const ZDocumentEmailSettingsSchema = z
  .object({
    recipientSigningRequest: z
      .boolean()
      .describe('Whether to send an email to all recipients that the document is ready for them to sign.')
      .default(true),
    recipientRemoved: z
      .boolean()
      .describe('Whether to send an email to the recipient who was removed from a pending document.')
      .default(true),
    recipientSigned: z
      .boolean()
      .describe('Whether to send an email to the document owner when a recipient has signed the document.')
      .default(true),
    documentPending: z
      .boolean()
      .describe(
        'Whether to send an email to the recipient who has just signed the document indicating that there are still other recipients who need to sign the document. This will only be sent if the document is still pending after the recipient has signed.',
      )
      .default(true),
    documentCompleted: z
      .boolean()
      .describe('Whether to send an email to all recipients when the document is complete.')
      .default(true),
    documentDeleted: z
      .boolean()
      .describe('Whether to send an email to all recipients if a pending document has been deleted.')
      .default(true),
    recipientRejected: z
      .boolean()
      .describe('Whether to send an email to the recipient who rejected the document, confirming that they did.')
      .default(true),
    ownerDocumentCompleted: z
      .boolean()
      .describe('Whether to send an email to the document owner when the document is complete.')
      .default(true),
    ownerRecipientExpired: z
      .boolean()
      .describe("Whether to send an email to the document owner when a recipient's signing window has expired.")
      .default(true),
    ownerDocumentCreated: z
      .boolean()
      .describe('Whether to send an email to the document owner when a document is created from a direct template.')
      .default(true),
    ownerDocumentRejected: z
      .boolean()
      .describe('Whether to send an email to the document owner when a recipient has rejected the document.')
      .default(true),
  })
  .strip()
  .catch(() => ({ ...DEFAULT_DOCUMENT_EMAIL_SETTINGS }));

export type TDocumentEmailSettings = z.infer<typeof ZDocumentEmailSettingsSchema>;

export const extractDerivedDocumentEmailSettings = (
  documentMeta?: Pick<DocumentMeta, 'emailSettings' | 'distributionMethod'> | null,
): TDocumentEmailSettings => {
  const emailSettings = ZDocumentEmailSettingsSchema.parse(documentMeta?.emailSettings ?? {});

  if (!documentMeta?.distributionMethod || documentMeta?.distributionMethod === DocumentDistributionMethod.EMAIL) {
    return emailSettings;
  }

  return {
    recipientSigningRequest: false,
    recipientRemoved: false,
    recipientSigned: false,
    documentPending: false,
    documentCompleted: false,
    documentDeleted: false,
    recipientRejected: false,
    ownerDocumentCompleted: emailSettings.ownerDocumentCompleted,
    ownerRecipientExpired: emailSettings.ownerRecipientExpired,
    ownerDocumentCreated: emailSettings.ownerDocumentCreated,
    ownerDocumentRejected: emailSettings.ownerDocumentRejected,
  };
};

export const DEFAULT_DOCUMENT_EMAIL_SETTINGS: TDocumentEmailSettings = {
  recipientSigningRequest: true,
  recipientRemoved: true,
  recipientSigned: true,
  documentPending: true,
  documentCompleted: true,
  documentDeleted: true,
  recipientRejected: true,
  ownerDocumentCompleted: true,
  ownerRecipientExpired: true,
  ownerDocumentCreated: true,
  ownerDocumentRejected: true,
};
