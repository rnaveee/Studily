import { useContext } from "react";
import { useInfiniteQuery, useMutation, useQuery, useQueryClient, type InfiniteData, type QueryClient } from "@tanstack/react-query";
import { api, ApiError } from "../../../lib/api";
import { useAuth } from "../../../lib/auth";
import { invalidateProgress } from "../../../lib/progressDelta";
import { toast } from "../../../lib/toast";
import type { FriendRequestItem, Page } from "../../../types";
import { SharedToken } from "./sharedToken";
import type { FeedComment, FeedLike, FeedMediaKind, FeedPost, FeedVisibility } from "./types";

const PAGE_SIZE = 12;
const PROFILE_PAGE_SIZE = 9;
const COMMENT_PAGE_SIZE = 20;
const STILL_KEEP_MS = 10 * 60_000;
const CLIP_KEEP_MS = 60_000;

export function mediaKeepMs(kind: FeedMediaKind | null): number {
  return kind === "video" ? CLIP_KEEP_MS : STILL_KEEP_MS;
}

type FeedPages = InfiniteData<Page<FeedPost>, number | null>;
type CommentPages = InfiniteData<Page<FeedComment>, number | null>;

export const feedKeys = {
  posts: ["feed", "posts"] as const,
  userPosts: (userId: number) => ["feed", "posts", userId] as const,
  singles: ["feed", "post"] as const,
  post: (id: number) => ["feed", "post", id] as const,
  comments: (id: number) => ["feed", "comments", id] as const,
  media: (id: number, kind: FeedMediaKind | null) => ["feed", "media", id, kind] as const,
  story: (id: number) => ["feed", "media", id, "story"] as const,
};

export function isGone(error: unknown): boolean {
  return error instanceof ApiError && error.status === 404;
}

export function useFeed(userId?: number) {
  const { user, guest } = useAuth();
  return useInfiniteQuery({
    queryKey: userId === undefined ? feedKeys.posts : feedKeys.userPosts(userId),
    queryFn: ({ pageParam }) =>
      api.get<Page<FeedPost>>(
        `/feed/posts?size=${userId === undefined ? PAGE_SIZE : `${PROFILE_PAGE_SIZE}&userId=${userId}`}${pageParam === null ? "" : `&before=${pageParam}`}`,
      ),
    initialPageParam: null as number | null,
    getNextPageParam: (last) => (last.hasMore ? last.items[last.items.length - 1]?.id : undefined),
    enabled: !!user?.emailVerified || guest,
  });
}

export function refreshPosts(qc: QueryClient) {
  void qc.invalidateQueries({ queryKey: feedKeys.posts });
  void qc.invalidateQueries({ queryKey: feedKeys.singles });
}

function patchPosts(qc: QueryClient, matches: (post: FeedPost) => boolean, patch: (post: FeedPost) => FeedPost) {
  qc.setQueriesData<FeedPages>({ queryKey: feedKeys.posts }, (feed) =>
    feed && {
      ...feed,
      pages: feed.pages.map((page) => ({
        ...page,
        items: page.items.map((post) => (matches(post) ? patch(post) : post)),
      })),
    },
  );
  qc.setQueriesData<FeedPost>({ queryKey: feedKeys.singles }, (post) => (post && matches(post) ? patch(post) : post));
}

function patchPost(qc: QueryClient, postId: number, patch: (post: FeedPost) => FeedPost) {
  patchPosts(qc, (post) => post.id === postId, patch);
}

export function usePost(postId: number) {
  return useQuery({
    queryKey: feedKeys.post(postId),
    queryFn: () => api.get<FeedPost>(`/feed/posts/${postId}`),
    retry: (count, error) => !isGone(error) && count < 1,
  });
}

export function useLikePost(postId: number) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (liked: boolean) =>
      liked
        ? api.put<FeedLike>(`/feed/posts/${postId}/like`)
        : api.del<FeedLike>(`/feed/posts/${postId}/like`),
    onMutate: (liked) =>
      patchPost(qc, postId, (post) => ({
        ...post,
        liked,
        likeCount: Math.max(0, post.likeCount + (liked ? 1 : -1)),
      })),
    onSuccess: (state) => patchPost(qc, postId, (post) => ({ ...post, ...state })),
    onError: (error, liked) => {
      patchPost(qc, postId, (post) => ({
        ...post,
        liked: !liked,
        likeCount: Math.max(0, post.likeCount + (liked ? -1 : 1)),
      }));
      if (isGone(error)) void qc.invalidateQueries({ queryKey: feedKeys.posts });
    },
  });
}

export function useSetVisibility(postId: number) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (visibility: FeedVisibility) =>
      api.put<FeedPost>(`/feed/posts/${postId}/visibility`, { visibility }),
    onSuccess: (updated) => {
      patchPost(qc, postId, () => updated);
      toast.success(updated.visibility === "PUBLIC" ? "Your post is now public" : "Only your friends can see it now");
    },
    onError: (error) => {
      if (isGone(error)) refreshPosts(qc);
    },
  });
}

export function useFollow(userId: number) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: () => api.post<FriendRequestItem>("/friends/requests", { userId }),
    onSuccess: (request) => {
      const accepted = request.status === "ACCEPTED";
      patchPosts(
        qc,
        (post) => post.user.id === userId,
        (post) => ({ ...post, relationship: accepted ? "FRIENDS" : "OUTGOING_PENDING", requestId: request.id }),
      );
      void qc.invalidateQueries({ queryKey: ["friends"] });
      void qc.invalidateQueries({ queryKey: ["schoolmates"] });
      if (accepted) {
        refreshPosts(qc);
        invalidateProgress(qc);
      }
      toast.success(accepted ? "You're now friends" : "Friend request sent");
    },
    onError: () => refreshPosts(qc),
  });
}

export function useComments(postId: number) {
  return useInfiniteQuery({
    queryKey: feedKeys.comments(postId),
    queryFn: ({ pageParam }) =>
      api.get<Page<FeedComment>>(
        `/feed/posts/${postId}/comments?size=${COMMENT_PAGE_SIZE}${pageParam === null ? "" : `&before=${pageParam}`}`,
      ),
    initialPageParam: null as number | null,
    getNextPageParam: (last) => (last.hasMore ? last.items[last.items.length - 1]?.id : undefined),
    staleTime: 0,
    retry: (count, error) => !isGone(error) && count < 1,
  });
}

export function useAddComment(postId: number) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (content: string) => api.post<FeedComment>(`/feed/posts/${postId}/comments`, { content }),
    onSuccess: (comment) => {
      qc.setQueryData<CommentPages>(feedKeys.comments(postId), (data) =>
        data && {
          ...data,
          pages: data.pages.map((page, i) => (i === 0 ? { ...page, items: [comment, ...page.items] } : page)),
        },
      );
      patchPost(qc, postId, (post) => ({ ...post, commentCount: post.commentCount + 1 }));
    },
  });
}

export function useDeleteComment(postId: number) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (commentId: number) => api.del<void>(`/feed/posts/${postId}/comments/${commentId}`),
    onSuccess: (_, commentId) => {
      qc.setQueryData<CommentPages>(feedKeys.comments(postId), (data) =>
        data && {
          ...data,
          pages: data.pages.map((page) => ({ ...page, items: page.items.filter((c) => c.id !== commentId) })),
        },
      );
      patchPost(qc, postId, (post) => ({ ...post, commentCount: Math.max(0, post.commentCount - 1) }));
    },
    onError: (error) => {
      if (isGone(error)) void qc.invalidateQueries({ queryKey: feedKeys.comments(postId) });
    },
  });
}

export function useFeedMedia(postId: number, kind: FeedMediaKind | null) {
  const token = useContext(SharedToken);
  const base = token ? `/public/posts/${token}` : `/feed/posts/${postId}`;
  return useQuery({
    queryKey: token ? (["feed", "shared-media", token, kind] as const) : feedKeys.media(postId, kind),
    queryFn: () => api.getBlob(`${base}/${kind}`),
    enabled: kind !== null,
    staleTime: Infinity,
    gcTime: mediaKeepMs(kind),
    retry: (count, error) => !isGone(error) && count < 1,
  });
}

export function useDeletePost() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (postId: number) => api.del<void>(`/feed/posts/${postId}`),
    onSuccess: (_, postId) => {
      qc.setQueriesData<FeedPages>({ queryKey: feedKeys.posts }, (feed) =>
        feed && {
          ...feed,
          pages: feed.pages.map((page) => ({ ...page, items: page.items.filter((p) => p.id !== postId) })),
        },
      );
      qc.removeQueries({ queryKey: feedKeys.comments(postId) });
      for (const kind of ["video", "poster", "photo"] as const) {
        qc.removeQueries({ queryKey: feedKeys.media(postId, kind) });
      }
      qc.removeQueries({ queryKey: feedKeys.story(postId) });
      toast.success("Post deleted");
    },
    onError: (error) => {
      if (isGone(error)) void qc.invalidateQueries({ queryKey: feedKeys.posts });
    },
  });
}
