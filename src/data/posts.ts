export type Post = {
  id: number;
  named: boolean;
  author: string;
  authorUsername?: string;
  avatar?: string;
  city: string;
  minutes: number;
  createdAt?: number;
  text: string;
  question?: string;
  image?: string;
  imageAlt?: string;
  likes: number;
  views?: number;
  comments: string[];
};
