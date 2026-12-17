import type { FlairRef, PostReward, RelationshipStatus } from "../../../types";

export type FeedVisibility = "FRIENDS" | "PUBLIC";

export interface FeedAuthor {
  id: number;
  username: string;
  name: string | null;
  avatarUrl: string | null;
  flair: FlairRef | null;
}

export interface FeedPost {
  id: number;
  user: FeedAuthor;
  startedAt: string;
  studiedMinutes: number;
  hasVideo: boolean;
  hasPoster: boolean;
  hasPhoto: boolean;
  width: number | null;
  height: number | null;
  createdAt: string;
  mine: boolean;
  likeCount: number;
  liked: boolean;
  commentCount: number;
  visibility: FeedVisibility;
  relationship: RelationshipStatus;
  requestId: number | null;
}

export type SharedPost = Pick<
  FeedPost,
  "startedAt" | "studiedMinutes" | "hasVideo" | "hasPoster" | "hasPhoto" | "width" | "height"
> &
  Pick<FeedAuthor, "username" | "name" | "avatarUrl" | "flair">;

export interface CreatedPost {
  post: FeedPost;
  reward: PostReward | null;
}

export interface FeedLike {
  likeCount: number;
  liked: boolean;
}

export interface FeedComment {
  id: number;
  user: FeedAuthor;
  content: string;
  createdAt: string;
  mine: boolean;
  canDelete: boolean;
}

export type FeedMediaKind = "video" | "poster" | "photo";
