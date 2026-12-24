import type { NextAuthConfig } from "next-auth";
import type { Permission } from "./types";

/**
 * Edge/Proxy-safe Auth.js base configuration without database or Node crypto imports.
 * Credentials provider authorization lives in `src/lib/auth/auth.ts`.
 */
export const authConfig: NextAuthConfig = {
  trustHost: true,
  pages: {
    signIn: "/login",
  },
  session: {
    strategy: "jwt",
    maxAge: 60 * 60 * 24 * 7, // 7 days
  },
  providers: [],
  callbacks: {
    jwt({ token, user, trigger, session }) {
      if (user) {
        token.userId = user.id;
        token.name = user.name;
        token.email = user.email;
        token.avatarUrl = user.avatarUrl ?? null;
        token.activeOrganizationId = user.activeOrganizationId ?? null;
        token.activeOrganizationName = user.activeOrganizationName ?? null;
        token.activeRoleId = user.activeRoleId ?? null;
        token.activeRoleName = user.activeRoleName ?? null;
        token.permissions = user.permissions ?? [];
      }

      if (trigger === "update" && session) {
        const updatePayload = session as {
          name?: string;
          avatarUrl?: string | null;
          activeOrganizationId?: string | null;
          activeOrganizationName?: string | null;
          activeRoleId?: string | null;
          activeRoleName?: string | null;
          permissions?: Permission[];
        };

        if (updatePayload.name !== undefined) {
          token.name = updatePayload.name;
        }
        if (updatePayload.avatarUrl !== undefined) {
          token.avatarUrl = updatePayload.avatarUrl;
        }
        if (updatePayload.activeOrganizationId !== undefined) {
          token.activeOrganizationId = updatePayload.activeOrganizationId;
          token.activeOrganizationName =
            updatePayload.activeOrganizationName ?? null;
          token.activeRoleId = updatePayload.activeRoleId ?? null;
          token.activeRoleName = updatePayload.activeRoleName ?? null;
          token.permissions = updatePayload.permissions ?? [];
        }
      }

      return token;
    },
    session({ session, token }) {
      if (session.user) {
        session.user.id = String(token.userId ?? token.sub ?? "");
        session.user.name = String(token.name ?? "");
        session.user.email = String(token.email ?? "");
        session.user.avatarUrl =
          typeof token.avatarUrl === "string" ? token.avatarUrl : null;
        session.user.activeOrganizationId =
          typeof token.activeOrganizationId === "string"
            ? token.activeOrganizationId
            : null;
        session.user.activeOrganizationName =
          typeof token.activeOrganizationName === "string"
            ? token.activeOrganizationName
            : null;
        session.user.activeRoleId =
          typeof token.activeRoleId === "string" ? token.activeRoleId : null;
        session.user.activeRoleName =
          typeof token.activeRoleName === "string" ? token.activeRoleName : null;
        session.user.permissions = Array.isArray(token.permissions)
          ? (token.permissions as Permission[])
          : [];
      }
      return session;
    },
  },
};
