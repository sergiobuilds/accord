import { sharedWriteAudience } from "../lib/privacy";
import { useWorkspaces } from "../lib/queries";

export function SharedWriteNotice({ ws, content }: { ws: string; content: string }) {
  const space = useWorkspaces().data?.find((w) => w.slug === ws);
  const message = sharedWriteAudience(space, content);
  return message ? <p className="workspace-write-note">{message}</p> : null;
}
