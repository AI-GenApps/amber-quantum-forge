import { ARCADE_LEGAL_UPDATED, type ArcadeLegalGame } from "./games";
import { LegalPage, SupportEmail } from "./legal-page";

export function SupportContent({ game }: { game: ArcadeLegalGame }) {
  return (
    <LegalPage game={game} title="Support" updated={ARCADE_LEGAL_UPDATED}>
      <p>
        Need help with {game.name}? Email <SupportEmail /> and tell us your device, the app version
        (Settings, then About) and what happened. We reply within two business days.
      </p>

      <h2>Common questions</h2>
      <ul>
        <li>
          <strong>Do I need an account?</strong> No. The whole game works offline with no account.
          Online features (saving your progress to the cloud and the daily leaderboard) sign you in
          as an anonymous guest the first time you use them.
        </li>
        <li>
          <strong>How do I keep my progress on another phone?</strong> Open Settings, then Online,
          and choose Sign in with Apple or Sign in with Google. On the new device sign in the same
          way and your saved progress is downloaded. We keep only your account id and the provider,
          never your email or name. Progress of a guest profile you leave is not moved.
        </li>
        <li>
          <strong>What is the daily board?</strong> Everyone gets the same board each day (UTC).
          Your finished game is sent to our server as a list of moves; the server plays it again to
          check it and works out your score itself. You can submit for today or yesterday (UTC).
        </li>
        <li>
          <strong>Why did my daily result not appear?</strong> The server only accepts a finished
          game that replays exactly on that day&apos;s board, and keeps your best result of the day.
          Check that your phone&apos;s date and time are right and that you are online, then play
          again.
        </li>
        <li>
          <strong>My progress differs between two devices.</strong> The game keeps the cloud copy
          and your device copy in step and asks you which to keep when both changed. Choose the one
          with the most progress.
        </li>
        <li>
          <strong>How do I delete my online data?</strong> Open Settings, then Online, and choose
          Delete my online data. It removes your display name, cloud save and daily results for this
          game, and signs a guest out of our servers. If you cannot open the app, email{" "}
          <SupportEmail /> with your game name and we will delete it for you. See the{" "}
          <a href={`/arcade/${game.id}/privacy`}>privacy policy</a> for details.
        </li>
      </ul>
    </LegalPage>
  );
}
