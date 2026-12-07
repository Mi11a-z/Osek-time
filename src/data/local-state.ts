import type { Post } from "./posts";
import type { ProfileUser } from "./profile";

export type LocalComment = { id: string; text: string; username: string; isAnonymous: boolean; avatar?: string; createdAt?: number; parentId?: string };
export type LocalPoll = { question: string; options: string[]; votes: number[]; voted: number[]; multiple: boolean; closesAt: number; voters?: number };
export type LocalPost = Omit<Post, "comments"> & {
  pinned?: boolean;
  poll?: LocalPoll;
  createdAt?: number;
  authorUsername?: string;
  comments: LocalComment[];
  legacyAnonymousComments: string[];
  isOwn: boolean;
  liked: boolean;
  saved: boolean;
  myCommentIndexes: number[];
};
export type LocalProfile = ProfileUser & { country: string };
export type LocalSnapshot = { ready: boolean; posts: LocalPost[]; profile: LocalProfile; avatar: string | null; error: string | null };
export const EMPTY_LOCAL_SNAPSHOT: LocalSnapshot = {
  ready: true,
  posts: [],
  profile: { name: "", username: "", city: "", country: "", bio: "" },
  avatar: null,
  error: null,
};
