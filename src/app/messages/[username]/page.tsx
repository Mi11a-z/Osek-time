import { MessagesView } from "../../../components/messages/MessagesView";
export default async function ConversationPage({ params }: { params: Promise<{ username: string }> }) {
  const { username } = await params;
  return <MessagesView username={username.toLowerCase()} />;
}
