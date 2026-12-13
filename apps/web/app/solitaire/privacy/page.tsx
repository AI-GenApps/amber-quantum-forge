import { LegalPage, SOLITAIRE_APP_NAME, SupportEmail } from "../legal-page";

export const metadata = {
  title: `Privacy Policy · ${SOLITAIRE_APP_NAME}`,
  description: `How ${SOLITAIRE_APP_NAME} handles your data.`,
};

// Source of truth: docs-public/legal/solitaire-privacy-policy.md. Keep both in step.
export default function SolitairePrivacyPage() {
  return (
    <LegalPage title="Privacy Policy" updated="2026-12-13">
      <p>
        {SOLITAIRE_APP_NAME} (package name <code>app.w3dev.solitaire</code>) is a solitaire game by
        W3 Dev Private Limited with three variants (Klondike, Spider and FreeCell) for iPhone, iPad,
        Android and web browsers. The whole game, including daily deals, stars, streaks and
        statistics, works completely offline. Going online is optional and adds a cloud copy of your
        progress and a daily leaderboard. This page explains what the game does, and does not, do
        with your data.
      </p>

      <h2>Summary</h2>
      <ul>
        <li>
          <strong>Playing collects nothing.</strong> Every variant, the daily deals, stars, streaks
          and statistics run on your device and make no network requests.
        </li>
        <li>
          <strong>Online features start as an anonymous guest.</strong> The first time you choose an
          online feature (cloud save or the daily leaderboard) the game signs you in as an anonymous
          guest. You never have to sign in, and there is no email or password.
        </li>
        <li>
          <strong>Signing in with Apple or Google is optional.</strong> It only saves your guest
          profile so you can use it on another device. We keep your account id and which provider
          you used, never your email address or your real name.
        </li>
        <li>
          <strong>Online features send three things:</strong> your account id, a display name you
          choose, and your game progress (a copy of your save and the winning moves of daily deals
          you submit).
        </li>
        <li>
          <strong>There is no chat and no free text between players.</strong> The leaderboard shows
          only a display name, a rank, moves, time and score.
        </li>
        <li>
          <strong>No ads. No in-app purchases. No analytics. No tracking.</strong>
        </li>
      </ul>

      <h2>Information we collect</h2>
      <p>Only when you use online features:</p>
      <ul>
        <li>
          <strong>Account id</strong> (a random id created by Firebase Authentication), so the
          server knows which cloud save and daily results are yours. It is anonymous until you
          choose to save your profile.
        </li>
        <li>
          <strong>Sign-in provider</strong> (guest, Apple or Google), only if you save your profile.
          This lets the game show &quot;Saved with Apple&quot; or &quot;Saved with Google&quot;.
        </li>
        <li>
          <strong>Display name</strong> (2 to 20 letters, digits, underscores, hyphens or spaces
          that you type; a name like <code>Player1234</code> is generated until you change it),
          shown on the daily leaderboard.
        </li>
        <li>
          <strong>Cloud save:</strong> your settings, statistics, stars, daily streak and results,
          unlocked look choices and any game you have in progress. This lets you continue on another
          device and restores your progress after a reinstall.
        </li>
        <li>
          <strong>Daily results:</strong> the date, variant, number of moves, time, score and the
          list of moves of a daily deal you finished. The server checks the result and ranks it on
          the leaderboard.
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
        not show them to other players. The app may show you the email of the account you signed in
        with; it reads it from your sign-in on your own device, keeps it there and never sends it to
        us. If you use Apple&apos;s Hide My Email, nothing about your real address reaches the game.
      </p>

      <h2>Services that process your data</h2>
      <ul>
        <li>
          <strong>Google Firebase Authentication</strong> creates and checks the anonymous guest
          user and, if you choose, links Sign in with Apple or Sign in with Google to it, as our
          service provider. Apple and Google process your sign-in under their own privacy policies.
        </li>
        <li>
          <strong>Our game server</strong> (Vercel hosting with a PostgreSQL database) stores your
          display name, your cloud save and your daily results.
        </li>
      </ul>
      <p>We do not sell your data and we do not share it for advertising.</p>

      <h2>Data stored on your device</h2>
      <p>
        Your progress (stars, streaks, statistics, settings and any game in progress) is saved on
        your device: in the app&apos;s private storage on Android and iOS, and in your
        browser&apos;s local storage on the web. You can remove it by uninstalling the app, clearing
        the app&apos;s storage in your device settings, or clearing the site data in your browser. A
        new guest id is created if you use an online feature again after that. If you saved your
        profile with Apple or Google, you can sign in again on any device and get your cloud save
        back. If your device backup is turned on, your operating system may include the app&apos;s
        save in that backup; that is done by your device and your operating system provider, not by
        us.
      </p>

      <h2>Network access</h2>
      <p>
        The Android app declares the <code>INTERNET</code> permission because the optional online
        features need it. They talk to our game server over HTTPS and to Google&apos;s sign-in
        service (and to Apple&apos;s or Google&apos;s sign-in sheet if you choose to save your
        profile). All art, sounds and fonts ship inside the app and are not loaded from the
        internet.
      </p>

      <h2>Other players</h2>
      <p>
        Other players see your display name, your rank, your moves, your time and your score on the
        daily leaderboard. They never see your account id. Choose a display name you are comfortable
        showing to strangers.
      </p>

      <h2>Keeping and deleting data</h2>
      <p>
        You can delete your online data yourself, as a guest or with a saved profile: open Settings,
        choose <strong>Delete my online data</strong> and confirm. This deletes your display name,
        your cloud save and every daily result (and so your leaderboard entries) right away. A guest
        sign-in is also removed from Firebase Authentication. An Apple or Google sign-in is kept,
        because it is shared with other W3 Dev games; email <SupportEmail /> if you also want that
        sign-in removed. Your progress stays on your device. Uninstalling the app does not by itself
        delete server records, so delete your online data first if you want it gone.
      </p>
      <p>
        If you cannot open the app, email <SupportEmail /> with your display name and we will delete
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
