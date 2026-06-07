export interface RequestContext {
  organizationId: string;
  userId: string;
}

export function resolveRequestContext(headers: Record<string, string | string[] | undefined>): RequestContext {
  const orgHeader = headers["x-org-id"];
  const userHeader = headers["x-user-id"];
  const organizationId = Array.isArray(orgHeader) ? orgHeader[0] : orgHeader;
  const userId = Array.isArray(userHeader) ? userHeader[0] : userHeader;

  return {
    organizationId: organizationId || "org-1",
    userId: userId || "user-1",
  };
}
