import { LegalPage, LUDO_APP_NAME, LUDO_DEVELOPER, SupportEmail } from "../legal-page";

export const metadata = {
  title: `Support · ${LUDO_APP_NAME}`,
  description: `Help and contact for ${LUDO_APP_NAME}.`,
};

export default function LudoSupportPage() {
  return (
    <LegalPage title="Support" updated="25 December 2026">
      <p>
        Need help with {LUDO_APP_NAME} (by {LUDO_DEVELOPER})? Email <SupportEmail /> and tell us
        your phone model, your Android or iOS version, the app version and what happened. For a
        purchase problem, include the order number from your Google Play or Apple receipt email. We
        aim to reply as soon as we can.
      </p>

      <h2>Common questions</h2>
      <ul>
        <li>
          <strong>Is it real-money gambling?</strong> No. Coins and diamonds are virtual items. You
          can buy them with real money, but they have no cash value and can never be withdrawn,
          cashed out or transferred to another player.
        </li>
        <li>
          <strong>Can I play offline?</strong> Yes. Playing the computer and Pass N Play work
          without a connection, and your XP syncs the next time you are online.
        </li>
        <li>
          <strong>Why do I need a 6?</strong> In the Classic and Quick rules, a 6 releases a token
          from the yard.
        </li>
        <li>
          <strong>How do I win Quick mode?</strong> Bring one token home and capture at least one
          opponent.
        </li>
        <li>
          <strong>How do I restore my purchases?</strong> Open the Store and tap{" "}
          <strong>Restore purchases</strong>. Purchases belong to the store account you bought with,
          so sign in to the same Google Play or Apple account on the phone first.
        </li>
        <li>
          <strong>How do I keep my coins and progress on a new phone?</strong> Open Settings and
          save your progress with Google sign-in (or Apple on iPhone and iPad). On the new phone,
          choose &quot;Already have a profile? Sign in&quot;. A guest profile cannot be moved.
        </li>
        <li>
          <strong>How do I cancel the Vortex Pass subscription?</strong> On Android, open Payments
          and subscriptions in the Google Play app, then Subscriptions. On iPhone or iPad, open
          Settings, tap your name, then Subscriptions. Choose Ludo Vortex and cancel. Deleting your
          account does not cancel it.
        </li>
        <li>
          <strong>How do I delete my account?</strong> See{" "}
          <a href="/ludo/delete-account">how to delete your account and data</a>.
        </li>
      </ul>

      <p>
        See the <a href="/ludo/privacy">privacy policy</a> for how your data is handled.
      </p>
    </LegalPage>
  );
}
