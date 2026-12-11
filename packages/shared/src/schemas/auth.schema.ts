import { z } from 'zod';

export const emailSchema = z.string().trim().toLowerCase().pipe(z.email());

export const displayNameSchema = z.string().trim().min(2).max(50);

export const familyRoleSchema = z.enum(['admin', 'member']);

export const createFamilySchema = z.object({
  name: z.string().trim().min(2).max(80),
});

export const magicLinkRequestSchema = z.object({
  email: emailSchema,
});

export const verifyMagicLinkSchema = z.object({
  token: z.string().trim().min(1),
});

export const acceptInvitationSchema = z.object({
  token: z.string().trim().min(1),
  displayName: displayNameSchema.optional(),
});

export const createInvitationSchema = z.object({
  email: emailSchema,
});

export type Email = z.infer<typeof emailSchema>;
export type DisplayName = z.infer<typeof displayNameSchema>;
export type FamilyRole = z.infer<typeof familyRoleSchema>;
export type CreateFamilyInput = z.infer<typeof createFamilySchema>;
export type MagicLinkRequestInput = z.infer<typeof magicLinkRequestSchema>;
export type VerifyMagicLinkInput = z.infer<typeof verifyMagicLinkSchema>;
export type AcceptInvitationInput = z.infer<typeof acceptInvitationSchema>;
export type CreateInvitationInput = z.infer<typeof createInvitationSchema>;

export interface AuthUserDto {
  id: string;
  email: string;
  displayName: string;
  needsProfileSetup: boolean;
}

export interface FamilySummaryDto {
  id: string;
  name: string;
  role: FamilyRole;
  memberCount: number;
  joinedAt: string;
}

export interface FamilyMemberDto {
  id: string;
  displayName: string;
  role: FamilyRole;
  joinedAt: string;
}

export interface AuthFamilySummaryDto {
  id: string;
  name: string;
  role: FamilyRole;
  joinedAt: string;
}

export interface AuthMeDto {
  user: AuthUserDto;
  families: AuthFamilySummaryDto[];
}
