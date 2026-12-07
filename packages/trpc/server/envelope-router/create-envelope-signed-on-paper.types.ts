import { zEmail } from '@documenso/lib/utils/zod';
import { z } from 'zod';
import { zfd } from 'zod-form-data';

import { zfdFile, zodFormData } from '../../utils/zod-form-data';
import { ZDocumentTitleSchema } from '../document-router/schema';
import type { TrpcRouteMeta } from '../trpc';

export const createEnvelopeSignedOnPaperMeta: TrpcRouteMeta = {
  openapi: {
    method: 'POST',
    path: '/envelope/create-signed-on-paper',
    contentTypes: ['multipart/form-data'],
    summary: 'Record a document signed on paper',
    description:
      'Record a document its recipients signed on paper: a completed document whose PDF is the scan, sealed, with every recipient a signer who signed on that day. Nobody is emailed. Only with an API token. Sending the same externalId again returns the document recorded the first time.',
    tags: ['Envelope'],
  },
};

export const ZCreateEnvelopeSignedOnPaperPayloadSchema = z.object({
  title: ZDocumentTitleSchema,
  externalId: z
    .string()
    .trim()
    .min(1)
    .max(255)
    .describe('Identifies the record in your system. The same one again returns the document recorded the first time.'),
  signedOn: z
    .string()
    .regex(/^\d{4}-\d{2}-\d{2}$/)
    .describe('The day the paper was signed, as YYYY-MM-DD. Not in the future.'),
  recordedBy: z.string().trim().min(1).max(255).describe('Who recorded it, shown in the audit log.'),
  recipients: z
    .array(
      z.object({
        name: z.string().trim().min(1).max(255),
        email: zEmail(),
      }),
    )
    .min(1)
    .max(20)
    .describe('The people who signed the paper.'),
});

export const ZCreateEnvelopeSignedOnPaperRequestSchema = zodFormData({
  payload: zfd.json(ZCreateEnvelopeSignedOnPaperPayloadSchema),
  file: zfdFile().describe('The scan of the signed paper, as a PDF.'),
});

export const ZCreateEnvelopeSignedOnPaperResponseSchema = z.object({
  id: z.string(),
  created: z.boolean().describe('False when a document with this externalId was already recorded.'),
});

export type TCreateEnvelopeSignedOnPaperRequest = z.infer<typeof ZCreateEnvelopeSignedOnPaperRequestSchema>;
export type TCreateEnvelopeSignedOnPaperResponse = z.infer<typeof ZCreateEnvelopeSignedOnPaperResponseSchema>;
