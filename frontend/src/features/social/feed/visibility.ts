import { Globe, Users } from "../../../components/icons";
import type { FeedVisibility } from "./types";

export const VISIBILITY_OPTIONS: { value: FeedVisibility; label: string }[] = [
  { value: "FRIENDS", label: "Friends only" },
  { value: "PUBLIC", label: "Public" },
];

export const VISIBILITY_ICON = { FRIENDS: Users, PUBLIC: Globe } as const;

export const VISIBILITY_HINT: Record<FeedVisibility, string> = {
  FRIENDS: "Only your friends can see it.",
  PUBLIC: "Everyone on Studily can see it, like it and comment.",
};
