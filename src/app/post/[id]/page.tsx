import { Suspense } from "react";
import { PostDetail } from "../../../components/posts/PostDetail";
import LoadingPost from "./loading";

type PostPageProps = { params: Promise<{ id: string }> };

async function ResolvedPost({ params }: PostPageProps) {
  const { id } = await params;
  const numericId = /^[1-9]\d*$/.test(id) && Number.isSafeInteger(Number(id)) ? Number(id) : 0;
  return <PostDetail key={id} postId={numericId} />;
}

export default function PostPage({ params }: PostPageProps) {
  return <Suspense fallback={<LoadingPost />}><ResolvedPost params={params} /></Suspense>;
}
