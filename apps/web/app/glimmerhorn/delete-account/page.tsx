import {
  GLIMMERHORN_APP_NAME,
  GLIMMERHORN_DEVELOPER,
  GLIMMERHORN_PACKAGE,
  LegalPage,
  SupportEmail,
} from "../legal-page";

export const metadata = {
  title: `Delete your account · ${GLIMMERHORN_APP_NAME}`,
  description: `How to delete your ${GLIMMERHORN_APP_NAME} account and data, in the app or by email.`,
};

export default function GlimmerhornDeleteAccountPage() {
  return (
    <LegalPage title="Delete your account and data" updated="2026-12-16">
      <p>
        <strong>App:</strong> {GLIMMERHORN_APP_NAME} (package <code>{GLIMMERHORN_PACKAGE}</code>)
        <br />
        <strong>Developer:</strong> {GLIMMERHORN_DEVELOPER}
      </p>
      <p>
        {GLIMMERHORN_APP_NAME} needs no account to play. If you turned on cloud save or the daily
        leaderboard, the game created an online profile for you (an anonymous guest, or a guest
        saved with Apple or Google). This page explains how to delete that profile and its data. You
        can do it yourself in the app, or by email if you cannot open the app.
      </p>

      <h2>Option 1: delete it in the app (immediate)</h2>
      <ol className="ml-5 list-decimal space-y-1">
        <li>Open {GLIMMERHORN_APP_NAME} and open Settings.</li>
        <li>
          In the <strong>Account</strong> card, tap <strong>Account</strong>.
        </li>
        <li>
          Tap <strong>Delete account</strong>, read the message and tap <strong>Continue</strong>.
          You can also tick &quot;Also erase my progress on this device&quot;.
        </li>
        <li>
          On the second screen (&quot;Delete for good?&quot;), tap{" "}
          <strong>Delete my account</strong>.
        </li>
      </ol>
      <p>
        The deletion happens on our server straight away. If it cannot be completed, the app tells
        you and keeps your profile, and you can try again.
      </p>

      <h2>Option 2: ask by email (without the app)</h2>
      <p>
        If you uninstalled the app or cannot open it, email <SupportEmail /> with the subject{" "}
        <strong>Delete my Glimmerhorn account</strong>.
      </p>
      <ul>
        <li>
          If you saved your profile with Apple or Google, send the email from that same email
          address, so we can match it to your profile.
        </li>
        <li>
          The app does not show a player ID. A guest profile has no name or email on our servers,
          only a random placeholder id, so we cannot match it to a person from outside the app. A
          guest profile can only be deleted reliably from inside the app (Option 1).
        </li>
      </ul>
      <p>
        We delete the profile within 30 days of your request and reply to confirm. We may ask you
        for details to confirm the profile is yours before deleting it.
      </p>

      <h2>What is deleted</h2>
      <p>These are removed from our servers when you delete your account in the app:</p>
      <ul>
        <li>your {GLIMMERHORN_APP_NAME} player record, including any display name;</li>
        <li>
          your cloud save: coins, gems, stars, best scores, cannon upgrades, buildings, champions,
          skins, your daily streak and your settings;
        </li>
        <li>
          your daily results, including the recorded controls and the score of each one, and so your
          leaderboard entries;
        </li>
        <li>
          if you were playing as a guest and nothing else is stored for the sign-in, the guest
          sign-in itself: the anonymous Firebase login and its account record on our API.
        </li>
      </ul>
      <p>
        If you tick &quot;Also erase my progress on this device&quot;, the progress saved on the
        phone is erased too. Otherwise it stays on the phone.
      </p>

      <h2>What is kept, and for how long</h2>
      <ul>
        <li>
          <strong>Apple or Google sign-in.</strong> If you saved your profile with Apple or Google,
          the sign-in is kept when you delete in the app, because it is shared with other games by
          the same developer. Your {GLIMMERHORN_APP_NAME} data is deleted, but these stay: the
          Firebase login, and on our API the account record (your email address or Apple private
          relay address, your name and profile picture link if the provider gave them, and your
          sign-in provider). Email <SupportEmail /> from that address and say you want them removed
          too, and we remove them within 30 days.
        </li>
        <li>
          <strong>Server logs.</strong> Ordinary hosting logs (IP address, time, route) are kept by
          our host for a short period and then removed by it. They hold no save or score data.
        </li>
        <li>
          <strong>Your device.</strong> Progress saved on your phone is not touched by the online
          deletion, unless you ticked the option above. Uninstalling the app removes it.
        </li>
      </ul>

      <h2>Before you delete</h2>
      <ul>
        <li>
          Deleting the online profile is permanent. The cloud copy of your coins, gems, stars and
          upgrades cannot be restored. If you did not erase the progress on the device, it stays
          there.
        </li>
        <li>
          Uninstalling the app does not delete the profile on our server. Delete the account first,
          then uninstall.
        </li>
        <li>The game has no purchases or subscriptions, so there is nothing to cancel.</li>
      </ul>

      <p>
        See the <a href="/glimmerhorn/privacy">privacy policy</a> for the full picture of what we
        collect. Questions: <SupportEmail />.
      </p>
    </LegalPage>
  );
}
