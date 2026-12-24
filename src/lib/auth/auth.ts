import NextAuth, { type DefaultSession } from "next-auth";
import Credentials from "next-auth/providers/credentials";
import type { Permission } from "./types";
import { authConfig } from "./auth.config";
import { loginSchema } from "@/modules/auth/schemas/auth.schema";
import { verifyUserCredentials } from "@/modules/auth/services/auth.service";

declare module "next-auth" {
  interface User {
    id: string;
    name: string;
    email: string;
    avatarUrl?: string | null;
    activeOrganizationId?: string | null;
    activeOrganizationName?: string | null;
    activeRoleId?: string | null;
    activeRoleName?: string | null;
    permissions?: Permission[];
  }

  interface Session {
    user: {
      id: string;
      name: string;
      email: string;
      avatarUrl?: string | null;
      activeOrganizationId: string | null;
      activeOrganizationName: string | null;
      activeRoleId: string | null;
      activeRoleName: string | null;
      permissions: Permission[];
    } & DefaultSession["user"];
  }
}

export const { handlers, auth, signIn, signOut } = NextAuth({
  ...authConfig,
  secret: process.env.AUTH_SECRET || "dev-only-change-auth-secret-before-prod",
  providers: [
    Credentials({
      name: "Credentials",
      credentials: {
        email: { label: "Email", type: "email" },
        password: { label: "Password", type: "password" },
      },
      async authorize(rawCredentials, request) {
        const parsed = loginSchema.safeParse(rawCredentials);
        if (!parsed.success) {
          return null;
        }

        try {
          const ipAddress =
            request?.headers.get("x-forwarded-for")?.split(",")[0]?.trim() ??
            null;
          const userAgent = request?.headers.get("user-agent") ?? null;

          const authenticated = await verifyUserCredentials(
            parsed.data.email,
            parsed.data.password,
            { ipAddress, userAgent }
          );

          return authenticated;
        } catch {
          return null;
        }
      },
    }),
  ],
});
