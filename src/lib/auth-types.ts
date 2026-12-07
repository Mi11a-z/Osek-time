export type AuthUser = {
  id: string;
  username: string;
  name: string;
  city: string;
  country: string;
  bio: string;
  avatar: string | null;
  role: "USER" | "MODERATOR" | "ADMIN";
  recoveryEmail?: string | null;
};
