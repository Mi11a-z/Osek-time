export type PublicUser = {
  username: string;
  displayName: string;
  avatar: string | null;
  city: string;
  country: string;
  bio: string;
  banned: boolean;
  bannedUntil?: string | null;
};
