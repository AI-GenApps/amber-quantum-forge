import { ARCADE_LEGAL_UPDATED, type ArcadeLegalGame } from "./games";
import { LegalPage, SupportEmail } from "./legal-page";

/** The same text as `docs-public/legal/arcade-privacy-policy.md`; keep the two in step. */
export function PrivacyContent({ game }: { game: ArcadeLegalGame }) {
  return (
    <LegalPage game={game} title="Privacy Policy" updated={ARCADE_LEGAL_UPDATED}>
      <p>
        {game.name} (bundle id <code>{game.bundleId}</code>) is a game by W3 Dev Private Limited for
        iPhone, iPad, Android and web browsers. The whole game is playable offline. Optional online
        features save your progress to the cloud and put your daily result on a leaderboard. This
        page explains what the game does, and does not, do with your data.
      </p>

      <h2>Summary</h2>
      <ul>
        <li>
          <strong>Offline play collects nothing.</strong> Playing, your best scores and your
          settings stay on your device and make no network requests.
        </li>
        <li>
          <strong>Online features start as an anonymous guest.</strong> The first time you use cloud
          save or the daily leaderboard the game signs you in as an anonymous guest. You never have
          to sign in, and there is no email or password.
        </li>
        <li>
          <strong>Signing in with Apple or Google is optional.</strong> It only saves your guest
          profile so you can use it on another device. We keep your account id and which provider
          you used, never your email address or your real name.
        </li>
        <li>
          <strong>Online features send three things:</strong> your account id, an optional display
          name you choose, and your game data (your saved progress and the moves and score of your
          daily games).
        </li>
        <li>
          <strong>No ads. No in-app purchases. No analytics. No tracking.</strong>
        </li>
      </ul>

      <h2>Information we collect</h2>
      <p>Only when you use the online features:</p>
      <ul>
        <li>
          <strong>Account id</strong> (a random id created by Firebase Authentication), so the
          server knows which saves and results are yours. It is anonymous until you choose to save
          your profile.
        </li>
        <li>
          <strong>Sign-in provider</strong> (guest, Apple or Google), only if you save your profile.
        </li>
        <li>
          <strong>Display name</strong> (up to 24 letters, digits, spaces or simple punctuation that
          you type; if you pick none, the leaderboard shows &quot;Player&quot; and four digits),
          shown to other players on the daily leaderboard.
        </li>
        <li>
          <strong>Cloud save:</strong> your progress in {game.name} (for example best scores,
          unlocked levels and settings of the game), so you can continue on another device.
        </li>
        <li>
          <strong>Daily results:</strong> the list of moves of a finished daily game (for a
          real-time game, your recorded controls) and the score the server works out from it, the
          date and when it was sent. The server plays the moves again to check them.
        </li>
        <li>
          <strong>Standard server request data</strong> (IP address, time, route), kept in our
          host&apos;s ordinary server logs to run and protect the service. We do not use it to
          identify you.
        </li>
      </ul>
      <p>
        We do not collect your name, email address, location, contacts, photos, microphone or camera
        data, advertising id or device identifiers other than the account id above.
      </p>
      <p>
        When you sign in with Apple or Google, Apple or Google may tell Firebase your email address
        or name. The game does not ask for them, does not store them in its own database and does
        not show them to other players.
      </p>

      <h2>Services that process your data</h2>
      <ul>
        <li>
          <strong>Google Firebase Authentication</strong> creates and checks the anonymous guest
          user and, if you choose, links Sign in with Apple or Sign in with Google to it, as our
          service provider. Apple and Google process your sign-in under their own privacy policies.
        </li>
        <li>
          <strong>Our game server</strong> (Vercel hosting with a PostgreSQL database) stores cloud
          saves and daily results.
        </li>
      </ul>
      <p>We do not sell your data and we do not share it for advertising.</p>

      <h2>Data stored on your device</h2>
      <p>
        Your progress, settings and guest sign-in are saved on your device only (in the app&apos;s
        private storage, or your browser&apos;s local storage on the web). You can remove them by
        deleting the app or clearing its data. A new guest id is created if you use online features
        again after that. If your device backup is turned on, your operating system may include the
        app&apos;s save in that backup.
      </p>

      <h2>Other players</h2>
      <p>
        Other players see your display name, score, best result (best tile or fastest win) and
        number of moves on the daily leaderboard. They do not see your account id. Choose a display
        name you are comfortable showing to strangers.
      </p>

      <h2>Keeping and deleting data</h2>
      <p>
        You can delete your online data yourself, as a guest or with a saved profile: open Settings,
        then Online, choose <strong>Delete my online data</strong> and confirm. This deletes your
        display name, cloud save and daily results for this game right away. A guest sign-in is also
        removed from Firebase Authentication. An Apple or Google sign-in is kept, because it is
        shared with other W3 Dev games; email us if you also want that sign-in removed. Your
        progress on your device stays there. Deleting the app does not by itself delete server
        records, so delete your online data first if you want it gone.
      </p>
      <p>
        If you cannot open the app, email <SupportEmail /> with the game name and we will delete
        your data for you within 30 days.
      </p>

      <h2>Children&apos;s privacy</h2>
      <p>
        The game is not designed for children and does not knowingly collect personal information
        from them. Online features ask for no name or contact details, only a display name you
        choose; do not use your real name.
      </p>

      <h2>Changes to this policy</h2>
      <p>
        If a future version changes what the game collects or shares (for example by adding ads or
        analytics), we will update this page and the date above before that version is released.
      </p>

      <h2>Contact</h2>
      <p>
        W3 Dev Private Limited · <SupportEmail />
      </p>
    </LegalPage>
  );
}
