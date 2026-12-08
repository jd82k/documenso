import type { TeamEmail } from '@prisma/client';

export type GetDocumentSenderOptions = {
  includeSenderDetails: boolean;
  owner: { name: string | null; email: string };
  team: { name: string; teamEmail: Pick<TeamEmail, 'email'> | null };
};

/**
 * Who emails about a document name as its sender: its owner, or, when the team's settings leave
 * out sender details, the team and its team email (empty when it has none). The signing page
 * makes the same choice. An owner without a name is named by their email.
 */
export const getDocumentSender = ({ includeSenderDetails, owner, team }: GetDocumentSenderOptions) =>
  includeSenderDetails
    ? { name: owner.name || owner.email, email: owner.email }
    : { name: team.name, email: team.teamEmail?.email ?? '' };
