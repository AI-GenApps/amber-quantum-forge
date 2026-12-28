import { Options } from "../online/Options";
import { useServices } from "./services";
import "../online/room.css";
export function Multiplayer({ expired }: { expired?: boolean }) {
  const { router } = useServices();
  return (
    <section
      class="phone-stack"
      style={{ padding: "24px", height: "100%", overflow: "auto", display: "block" }}
    >
      {expired && <p role="alert">This room is no longer available. Ask for a new invitation.</p>}
      <Options room={undefined} leave={undefined} close={() => router.reset("home")} />
    </section>
  );
}
