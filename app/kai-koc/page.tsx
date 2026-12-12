import KaiKocClient from "./KaiKocClient";

// The global account gate intentionally waits for the client session before
// rendering protected app content, so this route cannot be validated as instant.
export const instant = false;

export default function KaiKocPage() {
  return <KaiKocClient />;
}
