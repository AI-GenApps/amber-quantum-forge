import {
  GLIMMERHORN_APP_NAME,
  GLIMMERHORN_DEVELOPER,
  GLIMMERHORN_PACKAGE,
  LegalPage,
  SupportEmail,
} from "../legal-page";

export const metadata = {
  title: `Privacy Policy · ${GLIMMERHORN_APP_NAME}`,
  description: `How ${GLIMMERHORN_APP_NAME} handles your data.`,
};

// Source of truth: docs-public/legal/glimmerhorn-privacy-policy.md. Keep both in step.
export default function GlimmerhornPrivacyPage() {
  return (
    <LegalPage title="Privacy Policy" updated="2026-12-16">
      <p>
        {GLIMMERHORN_APP_NAME} (package name <code>{GLIMMERHORN_PACKAGE}</code>) is a free
        lane-defence game by {GLIMMERHORN_DEVELOPER} for iPhone, Android and web browsers. The whole
        game, including all 60 levels, upgrades, the Lantern Isle and the daily challenge, works
        completely offline. Going online is optional and adds a cloud copy of your progress and a
        daily leaderboard. This page explains what the game does, and does not, do with your data.
      </p>

      <h2>Summary</h2>
      <ul>
        <li>
          <strong>Playing collects nothing.</strong> Every level, upgrade and daily challenge runs
          on your device and makes no network requests.
        </li>
        <li>
          <strong>Online features start as an anonymous guest.</strong> The first time you turn on
          cloud save or the daily leaderboard the game signs you in as an anonymous guest. You never
          have to sign in, and there is no email or password to create.
        </li>
        <li>
          <strong>Signing in with Apple or Google is optional.</strong> It only saves your guest
          profile so you can use it on another device. Apple or Google then tells our sign-in
          service your email address (or Apple&apos;s private relay address), and sometimes your
          name and profile picture link; see below for what we keep.
        </li>
        <li>
          <strong>Online features send:</strong> your account id, your game progress (a copy of your
          save) and the recorded controls and score of daily challenges you finish.
        </li>
        <li>
          <strong>There is no chat and no free text between players.</strong> The leaderboard shows
          only a rank, a display name (if one is set, otherwise &quot;Player&quot;) and a score.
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
        </li>
        <li>
          <strong>Email address, name and profile picture link</strong>, only if you save your
          profile with Apple or Google and the provider shares them. They are held by Firebase
          Authentication and in our account record, are used only to run your sign-in and to find
          your profile if you ask us to delete it, and are never shown to other players. If you use
          Apple&apos;s Hide My Email, we only get Apple&apos;s private relay address. The game does
          not read your contacts or any other account data.
        </li>
        <li>
          <strong>Display name</strong> (up to 24 letters, digits, spaces or simple punctuation),
          shown on the daily leaderboard. This version of the game does not ask you for one, so
          entries show as &quot;Player&quot; unless a name has been set on your profile.
        </li>
        <li>
          <strong>Cloud save:</strong> your coins, gems, stars and best scores per level, cannon
          upgrades, buildings, champions and skins, your daily streak and your settings. This lets
          you continue on another device and restores your progress after a reinstall.
        </li>
        <li>
          <strong>Daily results:</strong> the date, the recorded controls of a finished daily
          challenge and the score the server works out from them. The server plays the controls
          again to check them and ranks the result on the leaderboard.
        </li>
        <li>
          <strong>Standard server request data</strong> (IP address, time, route), kept in our
          host&apos;s ordinary server logs to run and protect the service. We do not use it to
          identify you.
        </li>
      </ul>
      <p>
        We do not collect your location, contacts, photos, microphone or camera data, advertising id
        or device identifiers other than the account id above. The game contains no advertising,
        analytics or crash-reporting code.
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
          account record, cloud save and daily results.
        </li>
        <li>
          <strong>Web version only:</strong> the browser version is served as static files by
          Cloudflare, which keeps ordinary access logs. The iPhone and Android apps carry all art
          and sounds inside the app and load nothing from Cloudflare.
        </li>
      </ul>
      <p>We do not sell your data and we do not share it for advertising.</p>

      <h2>Data stored on your device</h2>
      <p>
        Your progress, settings and guest sign-in are saved on your device: in the app&apos;s
        private storage on Android and iOS, and in your browser&apos;s local storage on the web. You
        can remove them by uninstalling the app, clearing the app&apos;s storage in your device
        settings, or clearing the site data in your browser. A new guest id is created if you use an
        online feature again after that. If your device backup is turned on, your operating system
        may include the app&apos;s save in that backup; that is done by your device and your
        operating system provider, not by us.
      </p>

      <h2>Network access</h2>
      <p>
        The Android app declares the <code>INTERNET</code> permission because the optional online
        features need it. They talk to our game server over HTTPS and to Google&apos;s sign-in
        service (and to Apple&apos;s or Google&apos;s sign-in sheet if you choose to save your
        profile). The game asks for no other permission.
      </p>

      <h2>Other players</h2>
      <p>
        Other players see your rank, your display name (or &quot;Player&quot;) and your score on the
        daily leaderboard. They never see your account id, email address or name from your sign-in.
      </p>

      <h2>Keeping and deleting data</h2>
      <p>
        You can delete your online data yourself, as a guest or with a saved profile: open Settings,
        then Account, choose <strong>Delete account</strong> and confirm twice. This deletes your
        display name, your cloud save and every daily result (and so your leaderboard entries) right
        away. A guest sign-in is also removed from Firebase Authentication. An Apple or Google
        sign-in is kept, because it is shared with other ZyberStudio games; email <SupportEmail />{" "}
        if you also want that sign-in removed. Your progress stays on your device unless you choose
        to erase it too. Uninstalling the app does not by itself delete server records, so delete
        your account first if you want it gone. Exactly what is deleted and kept is described on the{" "}
        <a href="/glimmerhorn/delete-account">delete account page</a>.
      </p>
      <p>
        If you cannot open the app, email <SupportEmail /> with the subject &quot;Delete my
        Glimmerhorn account&quot; and we will delete your data for you within 30 days.
      </p>

      <h2>Children&apos;s privacy</h2>
      <p>
        The game is not designed for children and does not knowingly collect personal information
        from them. Online features ask for no name or contact details; do not use your real name as
        a display name.
      </p>

      <h2>Changes to this policy</h2>
      <p>
        If a future version changes what the game collects or shares (for example by adding ads,
        purchases or analytics), we will update this page and the date above before that version is
        released.
      </p>

      <h2>Contact</h2>
      <p>
        {GLIMMERHORN_DEVELOPER} · <SupportEmail />
      </p>
    </LegalPage>
  );
}
