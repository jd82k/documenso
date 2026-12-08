import type { TeamEmail } from '@prisma/client';

export type GetDocumentOwnerEmailOptions = {
  owner: { name: string | null; email: string };
  team: { teamEmail: Pick<TeamEmail, 'name' | 'email'> | null } | null;
};

/**
 * Where emails meant for a document's owner go: to the team's email when the team has one, so
 * whoever reads it hears about every document of the team, whoever sent it; else to the owner.
 */
export const getDocumentOwnerEmail = ({ owner, team }: GetDocumentOwnerEmailOptions) =>
  team?.teamEmail
    ? { name: team.teamEmail.name, address: team.teamEmail.email }
    : { name: owner.name ?? '', address: owner.email };
