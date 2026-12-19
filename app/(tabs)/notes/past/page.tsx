import { NotesTabs } from "@/components/notes/NotesTabs";
import { PastMessagesList } from "@/components/notes/PastMessagesList";

export default function PastMessagesPage() {
  // This week's message is listed too, as soon as a note is taken on it.
  return (
    <div className="pb-8">
      <NotesTabs />
      <PastMessagesList />
    </div>
  );
}
