import type { Prisma } from '@prisma/client';

/**
 * The document data (the PDFs) of the items of the envelopes matching `where`. Read it before
 * deleting the envelopes, and pass it to `deleteUnusedDocumentData` after.
 *
 * The relation between an envelope item and its document data is held by the item, so deleting an
 * envelope deletes its items but leaves their document data behind, where nothing can reach or
 * remove it anymore. Each item has document data of its own (`@@unique([documentDataId])`).
 */
export const findEnvelopeDocumentDataIds = async (tx: Prisma.TransactionClient, where: Prisma.EnvelopeWhereInput) => {
  const items = await tx.envelopeItem.findMany({
    where: { envelope: where },
    select: { documentDataId: true },
  });

  return items.map((item) => item.documentDataId);
};

// Well below PostgreSQL's limit on the parameters of one query.
const DELETE_BATCH_SIZE = 1000;

/**
 * Deletes these document data that no envelope item uses anymore, as deleting an envelope item does
 * (`UNSAFE_deleteEnvelopeItem`).
 */
export const deleteUnusedDocumentData = async (tx: Prisma.TransactionClient, documentDataIds: string[]) => {
  for (let start = 0; start < documentDataIds.length; start += DELETE_BATCH_SIZE) {
    await tx.documentData.deleteMany({
      where: {
        id: { in: documentDataIds.slice(start, start + DELETE_BATCH_SIZE) },
        envelopeItem: { is: null },
      },
    });
  }
};
