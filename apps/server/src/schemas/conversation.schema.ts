import { z } from "zod";

export const createConversationSchema = z.object({
  /** Array of user IDs to include (must have at least 1 other user) */
  memberIds: z
    .array(z.string().min(1))
    .min(1, "At least one member is required"),
  /** Name — required for groups, ignored for DMs */
  name: z.string().min(1).max(100).optional(),
  /** If true, create a group chat. If false/omitted, create a DM */
  isGroup: z.boolean().optional().default(false),
});

export const addMemberSchema = z.object({
  userId: z.string().min(1, "User ID is required"),
});

export type CreateConversationInput = z.infer<typeof createConversationSchema>;
export type AddMemberInput = z.infer<typeof addMemberSchema>;
