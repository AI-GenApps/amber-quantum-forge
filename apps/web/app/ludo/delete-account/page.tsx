import { LegalPage, LUDO_APP_NAME, LUDO_DEVELOPER, SupportEmail } from "../legal-page";

export const metadata = {
  title: `Delete your account · ${LUDO_APP_NAME}`,
  description: `How to delete your ${LUDO_APP_NAME} account and data, in the app or by email.`,
};

export default function LudoDeleteAccountPage() {
  return (
    <LegalPage title="Delete your account and data" updated="14 December 2026">
      <p>
        <strong>App:</strong> {LUDO_APP_NAME} (package <code>app.w3dev.ludo</code>)
        <br />
        <strong>Developer:</strong> {LUDO_DEVELOPER} (Google Play developer name)
      </p>
      <p>
        This page explains how to ask for your {LUDO_APP_NAME} account and its data to be deleted.
        You can do it yourself in the app, or by email if you cannot open the app.
      </p>

      <h2>Option 1: delete it in the app (immediate)</h2>
      <ol className="ml-5 list-decimal space-y-1">
        <li>Open {LUDO_APP_NAME} and open Settings.</li>
        <li>
          In the <strong>Account</strong> section, tap <strong>Delete account</strong>.
        </li>
        <li>
          Read the first confirmation and tap <strong>Continue</strong>.
        </li>
        <li>
          On the second confirmation (&quot;Are you sure? This cannot be undone.&quot;), tap{" "}
          <strong>Delete account</strong>.
        </li>
      </ol>
      <p>
        The deletion happens on our server straight away. If it cannot be completed, the app tells
        you and keeps your account, and you can try again.
      </p>

      <h2>Option 2: ask by email (without the app)</h2>
      <p>
        If you uninstalled the app or cannot open it, email <SupportEmail /> with the subject{" "}
        <strong>Delete my Ludo Vortex account</strong>.
      </p>
      <ul>
        <li>
          If you saved your profile with Google (or Apple), send the email from that same email
          address, so we can match it to your account.
        </li>
        <li>
          The app does not show a player ID, so otherwise include your display name and the
          approximate date you last played.
        </li>
      </ul>
      <p>
        We delete the account within 30 days of your request and reply to confirm. A guest account
        that has no linked email can only be matched by display name and date, so it can be hard to
        find; deleting it in the app (Option 1) is the reliable way. We may ask you for details to
        confirm the account is yours before deleting it.
      </p>

      <h2>What is deleted</h2>
      <p>These are removed from our servers when your account is deleted:</p>
      <ul>
        <li>your player profile, including your display name and avatar;</li>
        <li>
          your progress: level and XP, your daily reward streak, and your claimed ad, XP and
          free-play rewards;
        </li>
        <li>
          your coin and diamond balances, including any you bought, and the history of changes to
          them;
        </li>
        <li>your unlocked dice, token and board themes and other inventory;</li>
        <li>
          your Vortex Pass subscription record and entitlement (this does not cancel the
          subscription, see below);
        </li>
        <li>
          your open matchmaking requests and any private rooms you created that have not started;
        </li>
        <li>
          your guest sign-in: a guest login and its account record are deleted from Firebase
          Authentication and from our API.
        </li>
      </ul>

      <h2>What is kept, and for how long</h2>
      <ul>
        <li>
          <strong>Past matches.</strong> Matches you played stay in the history of the other
          players, but your seat is detached from you: your display name is removed and your player
          ID is replaced with a random deleted-player ID. A match that is still being played when
          you delete is counted as a forfeit for your seat.
        </li>
        <li>
          <strong>Purchase and transaction records.</strong> The purchase events we received from
          RevenueCat (product, time, order or transaction ID, refund or cancellation state) are
          kept, but they are no longer linked to you; their player ID is replaced with the same
          random deleted-player ID. We keep them for as long as accounting, tax and refund-fraud
          rules require, and so a purchase is never granted twice. Google Play and RevenueCat also
          keep their own purchase records under their own policies and the law.
        </li>
        <li>
          <strong>Apple or Google sign-in.</strong> If you saved your profile with Apple or Google,
          that sign-in is kept when you delete in the app, because it is shared with other W3 Dev
          games. Your Ludo data is deleted, but the sign-in itself (your account ID and sign-in
          provider) stays. Email <SupportEmail /> and say you want it removed too, and we remove it
          within 30 days.
        </li>
        <li>
          <strong>Crash reports.</strong> They carry no account identifier and are deleted
          automatically by Firebase Crashlytics after 90 days.
        </li>
        <li>
          <strong>Anonymised aggregates.</strong> We may keep counts and totals that cannot be
          traced back to you.
        </li>
      </ul>

      <h2>Before you delete</h2>
      <ul>
        <li>
          Deleting is permanent. Coins, diamonds, XP and themes, including those you bought, are
          lost and cannot be restored.
        </li>
        <li>
          <strong>A Vortex Pass subscription is not cancelled</strong> when you delete the account.
          Cancel it in the Google Play app (Payments and subscriptions, then Subscriptions), or you
          will keep being charged.
        </li>
        <li>
          Uninstalling the app does not delete the account on our server. Delete the account first,
          then uninstall.
        </li>
      </ul>

      <p>
        See the <a href="/ludo/privacy">privacy policy</a> for the full picture of what we collect.
        Questions: <SupportEmail />.
      </p>
    </LegalPage>
  );
}
