import { CHESS_APP_NAME, LegalPage, SupportEmail } from "../legal-page";

export const metadata = {
  title: `Privacy Policy · ${CHESS_APP_NAME}`,
  description: `How ${CHESS_APP_NAME} handles your data.`,
};

export default function ChessPrivacyPage() {
  return (
    <LegalPage title="Privacy Policy" updated="2026-12-17">
      <p>
        {CHESS_APP_NAME} (bundle id <code>app.w3dev.chess</code>) is a chess game by W3 Dev Private
        Limited for iPhone, iPad, Android and web browsers. You can play the computer, share one
        device, solve puzzles and play the daily puzzle completely offline, and you can play other
        people online. This page explains what the game does, and does not, do with your data.
      </p>

      <h2>Summary</h2>
      <ul>
        <li>
          <strong>Offline modes collect nothing.</strong> Playing the computer, pass and play,
          puzzles and the daily puzzle make no network requests.
        </li>
        <li>
          <strong>Online play starts as an anonymous guest.</strong> The first time you open online
          play the game signs you in as an anonymous guest. You never have to sign in, and there is
          no email or password.
        </li>
        <li>
          <strong>Signing in with Apple or Google is optional.</strong> It only saves your guest
          profile so you can use it on another device. We keep your account id and which provider
          you used, never your email address or your real name.
        </li>
        <li>
          <strong>Online play sends three things:</strong> your account id (the anonymous guest id,
          or the same id once you save your profile), the username you choose, and your game
          activity (moves, results, time control and online rating).
        </li>
        <li>
          <strong>The Daily memory challenge has a public leaderboard.</strong> Memory training is
          offline too, but if you submit your score for the day, your username, accuracy and time
          are shown to everyone on that day&apos;s leaderboard. It is deleted with your online
          profile.
        </li>
        <li>
          <strong>Chat is a fixed list of phrases.</strong> You cannot type free text to other
          players.
        </li>
        <li>
          <strong>No ads. No in-app purchases. No analytics. No tracking.</strong>
        </li>
      </ul>

      <h2>Information we collect</h2>
      <p>Only when you use online play:</p>
      <ul>
        <li>
          <strong>Account id</strong> (a random id created by Firebase Authentication), so the
          server knows which games and rating are yours. It is anonymous until you choose to save
          your profile.
        </li>
        <li>
          <strong>Sign-in provider</strong> (guest, Apple or Google), only if you save your profile.
          This lets the game show &quot;Saved with Apple&quot; or &quot;Saved with Google&quot;.
        </li>
        <li>
          <strong>Username</strong> (3 to 20 letters, digits or underscores that you type; guests
          get a <code>guest_</code> prefix), shown to your opponent and in the lobby.
        </li>
        <li>
          <strong>Game activity:</strong> moves, results, time control, clocks, online rating and
          the preset chat phrases you send. This runs the game, checks moves and clocks on the
          server, settles ratings and lets you rematch.
        </li>
        <li>
          <strong>Daily memory challenge score,</strong> only if you submit it: the day, the pieces
          you placed, your accuracy and your time. This ranks you on that day&apos;s public
          leaderboard (one score per player per day, checked by the server).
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
        not show them to other players. The Online profile page of Settings shows you the email of
        the account you signed in with; the app reads it from your sign-in on your own device, keeps
        it there and never sends it to us. If you use Apple&apos;s Hide My Email, nothing about your
        real address reaches the game, and the page shows the relay address Apple gave it.
      </p>

      <h2>Services that process your data</h2>
      <ul>
        <li>
          <strong>Google Firebase Authentication</strong> creates and checks the anonymous guest
          user and, if you choose, links Sign in with Apple or Sign in with Google to it, as our
          service provider. Apple and Google process your sign-in under their own privacy policies.
        </li>
        <li>
          <strong>Our game server</strong> (Vercel hosting with a PostgreSQL database and Redis)
          stores matches, ratings and usernames and passes live moves between players.
        </li>
      </ul>
      <p>We do not sell your data and we do not share it for advertising.</p>

      <h2>Data stored on your device</h2>
      <p>
        Your offline progress (stars, streaks, rating against the computer, settings) and your guest
        sign-in are saved on your device only. You can remove them by deleting the app or clearing
        its data. A new guest id is created if you play online again after that. If you saved your
        profile with Apple or Google, you can sign in again on any device and get it back. If your
        device backup is turned on, your operating system may include the app&apos;s save in that
        backup.
      </p>

      <h2>Other players</h2>
      <p>
        Online matches may include AI opponents when no other player is available. An AI opponent
        plays only casual (unrated) quick matches and never changes your rating.
      </p>
      <p>
        Other players see your username, your online rating and your moves. Match data sent to your
        opponent&apos;s app also contains your random guest id, which the game does not display.
        Anyone who opens the Daily memory challenge leaderboard sees the username, accuracy and time
        of every player who submitted a score that day, the same username you use in online games;
        your account id is not shown there. Other players cannot send you free text. Choose a
        username you are comfortable showing to strangers.
      </p>

      <h2>Keeping and deleting data</h2>
      <p>
        You can delete your online profile yourself, as a guest or with a saved profile: open
        Settings, then <strong>Delete my online profile</strong>, and confirm twice. This deletes
        your username, rating, online game history and Daily memory challenge scores right away. A
        guest sign-in is also removed from Firebase Authentication. An Apple or Google sign-in is
        kept, because it is shared with other W3 Dev games; email us if you also want that sign-in
        removed. Opponents who played you keep a record of that game that shows &quot;Deleted
        player&quot; instead of your username. Your offline progress stays on your device. Deleting
        the app does not by itself delete server records, so delete your online profile first if you
        want it gone.
      </p>
      <p>
        If you cannot open the app, email <SupportEmail /> with your username and we will delete the
        profile for you within 30 days.
      </p>

      <h2>Children&apos;s privacy</h2>
      <p>
        The game is not designed for children and does not knowingly collect personal information
        from them. Online play asks for no name or contact details, only a username you choose; do
        not use your real name.
      </p>

      <h2>Changes to this policy</h2>
      <p>
        If a future version changes what the game collects or shares, we will update this page and
        the date above before that version is released.
      </p>

      <h2>Contact</h2>
      <p>
        W3 Dev Private Limited · <SupportEmail />
      </p>
    </LegalPage>
  );
}
