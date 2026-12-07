export type ProfileTab = "posts" | "likes" | "comments" | "saved" | "complaints";

export type ProfileUser = {
  name: string;
  username: string;
  city: string;
  bio: string;
};

export const profileTabs: { id: ProfileTab; label: string }[] = [
  { id: "posts", label: "Публикации" },
  { id: "likes", label: "Лайки" },
  { id: "comments", label: "Комментарии" },
  { id: "saved", label: "Сохранённое" },
  { id: "complaints", label: "Жалобы" },
];
