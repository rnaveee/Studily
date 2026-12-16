import { useQuery } from "@tanstack/react-query";
import { api } from "../../lib/api";
import { useAuth } from "../../lib/auth";
import type { Conversation } from "../../types";

export function useUnreadMessages({ poll = false }: { poll?: boolean } = {}): boolean {
  const { user } = useAuth();
  const conversations = useQuery({
    queryKey: ["conversations", "list"],
    queryFn: () => api.get<Conversation[]>("/conversations"),
    enabled: !!user?.emailVerified,
    refetchInterval: poll ? 15000 : false,
  });
  return conversations.data?.some((c) => c.unread) ?? false;
}
