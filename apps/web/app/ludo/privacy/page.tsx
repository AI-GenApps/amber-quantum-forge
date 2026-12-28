import { LegalPage, LUDO_APP_NAME, LUDO_DEVELOPER, SupportEmail } from "../legal-page";

export const metadata = {
  title: `Privacy Policy · ${LUDO_APP_NAME}`,
  description: `How ${LUDO_APP_NAME} handles your data.`,
};

export default function LudoPrivacyPage() {
  return (
    <LegalPage title="Privacy Policy" updated="25 December 2026">
      <p>
        {LUDO_APP_NAME} (package <code>app.w3dev.ludo</code>) is a Ludo board game for Android,
        iPhone and iPad. It is made by Akhilesh, an individual developer, under the developer name{" "}
        {LUDO_DEVELOPER}, in India. You can play against the computer, with friends on one device,
        and online. This policy explains what the app and our servers handle and why. You can
        contact us at <SupportEmail />.
      </p>

      <h2>Summary</h2>
      <ul>
        <li>
          The app signs you in as an anonymous guest. Saving your progress with a Google account is
          optional. On iPhone and iPad you can use an Apple account instead.
        </li>
        <li>
          We keep your game progress and purchases on our servers so the game is fair and your
          progress survives reinstalling.
        </li>
        <li>
          Optional rewarded video ads are served by Google AdMob, which uses your advertising ID.
        </li>
        <li>
          There is no chat or messaging between players. Online play exchanges moves only; other
          players see a name and avatar for each seat. Online matches may include AI opponents when
          no other player is available.
        </li>
        <li>
          You can delete your account in the app or by email. We do not sell your data. For accounts
          linked to Google or Apple, the shared sign-in record is kept after deletion (see{" "}
          <a href="/ludo/delete-account">the delete account page</a>).
        </li>
      </ul>

      <h2>Information we collect</h2>
      <p>
        <strong>Account and identifiers.</strong> The app signs you in as a guest with Firebase
        Authentication, which creates an anonymous user ID. If you choose to save your progress with
        Google (or Apple on iPhone and iPad), we also receive your account ID, your email address,
        your name and your profile picture URL from that provider, and keep them with your account.
        With Apple you can hide your email, in which case we receive Apple&apos;s private relay
        address. We create a game player ID from this for our servers. A Google or Apple sign-in is
        shared with other games by the same developer that use the same Firebase project.
      </p>
      <p>
        <strong>Player profile.</strong> The display name and avatar you pick during setup are
        stored on your device and are removed when you uninstall the app or clear its data. Your
        avatar is never sent to our servers. Your display name is sent only when you create or join
        a private room with friends, so your friends see it at that table; our servers keep it with
        that room and match.
      </p>
      <p>
        <strong>Game data.</strong> Matches you play online, their moves and results, your level and
        XP, your coin and diamond balances and the history of changes to them, the themes you own
        and your daily reward streak. In-app actions that change your game, such as starting or
        finishing a match, claiming a reward or using the store, are recorded by our server. This is
        stored so the game is fair and your progress survives reinstalling.
      </p>
      <p>
        <strong>Purchase history.</strong> When you buy coins, diamonds, a starter pack or the
        Vortex Pass subscription, the purchase is processed by Google Play Billing on Android, or by
        Apple on iPhone and iPad. We use RevenueCat to manage purchases and subscriptions.
        RevenueCat and our servers receive your player ID, the product bought, the time, an order or
        transaction ID, and whether it was refunded or cancelled.{" "}
        <strong>We do not receive or store your payment card or billing details</strong>; Google
        Play or Apple handles them.
      </p>
      <p>
        <strong>Advertising ID and ad data.</strong> If you choose to watch an optional rewarded
        video ad, the app uses Google AdMob. AdMob and its partners may collect your device&apos;s
        advertising ID, an approximate location derived from your IP address, device and app
        information, and ad interaction data, to serve and measure ads and to prevent fraud. Our
        server also receives a verification message from AdMob that carries your player ID, so we
        can grant the reward once and not twice.
      </p>
      <p>
        <strong>Crash logs and diagnostics.</strong> In released builds, if the app crashes or hits
        an unexpected error, Google Firebase Crashlytics, acting as our service provider, receives a
        crash report: the error and its stack trace, your device model and operating system version,
        the app version, how much memory and storage was free, and a random installation ID that
        Firebase creates for the app on your device. We do not attach your player ID, email or any
        other identifier of ours to these reports, and we use them only to find and fix bugs.
      </p>
      <p>
        <strong>Standard server data.</strong> Like any web service, our hosting provider keeps
        ordinary request logs (such as IP address, time and route) to run and protect the service.
        We do not use them to identify you.
      </p>
      <p>
        We do not collect your precise location, contacts, photos, files, microphone, camera or
        messages.
      </p>

      <h2>Coins and diamonds</h2>
      <p>
        Coins and diamonds are virtual items inside the game. You can buy them with real money, but
        they have no cash value and cannot be withdrawn, cashed out, redeemed for money or anything
        of real-world value, or transferred between players.
      </p>

      <h2>Other players</h2>
      <p>
        There is no chat, voice or free-text messaging between players. In a private room with
        friends, the other players see the display name you picked, and they see your moves. In a
        quick online match, every seat shows a name and avatar that the game generates, not the
        display name or avatar you picked. Online matches may include AI opponents when no other
        player is available. The match data sent to the other players&apos; apps does not contain
        your account ID or anyone else&apos;s: each seat is identified by a random per-match ID.
      </p>

      <h2>How we use information</h2>
      <p>
        To run and secure the game, match you with other players, keep your progress, grant and
        restore purchases and rewards, prevent cheating and abuse, show optional rewarded ads, find
        and fix crashes, and understand and improve how the app is used.
      </p>

      <h2>Who we share it with</h2>
      <p>
        We use service providers that process data for us: Google (Firebase Authentication,
        Firestore, Crashlytics, and Google Play Billing), Apple (sign-in and purchases on iPhone and
        iPad), RevenueCat (purchase management), our hosting provider, Vercel, and our database
        provider, Neon (PostgreSQL hosting). Google AdMob receives advertising data as described
        above. We do not sell your personal information. We may disclose information if the law
        requires it or to protect the game and its players.
      </p>

      <h2>Consent for ads</h2>
      <p>
        Where the law requires it (for example in the European Economic Area and the United
        Kingdom), the app shows Google&apos;s consent form before the first rewarded ad, and ads are
        only requested if consent allows it. Ads are optional: you can simply not watch them. You
        can reset or delete your advertising ID in your phone&apos;s settings. The app has no screen
        to reopen the consent form yet; to change your choice, email <SupportEmail /> or clear the
        app&apos;s data in Android settings or delete and reinstall the app (this can also remove a
        guest login from the phone, so save your profile with Google or Apple first).
      </p>

      <h2>Security</h2>
      <p>Data is sent over encrypted connections (HTTPS). No system is perfectly secure.</p>

      <h2>Keeping and deleting data</h2>
      <p>
        We keep your account and game data for as long as your account exists. Deleting your account
        removes it, except, for accounts linked to Google or Apple, the shared sign-in record (see{" "}
        <a href="/ludo/delete-account">the delete account page</a>). We delete it within 30 days of
        a request at the latest (in the app it happens straight away). Purchase and transaction
        records are kept, no longer linked to you, for as long as accounting, tax and
        fraud-prevention rules require. Crash reports are kept by Firebase Crashlytics for 90 days
        and are then deleted automatically.
      </p>
      <p>
        You can delete your account yourself, as a guest or with a saved profile: open Settings, tap{" "}
        <strong>Delete account</strong> and confirm twice. If you cannot open the app, email{" "}
        <SupportEmail />. Exactly what is deleted and what is kept is described on{" "}
        <a href="/ludo/delete-account">the delete account page</a>. Deleting your account does not
        cancel a Vortex Pass subscription: cancel it in Google Play, or in your Apple account&apos;s
        subscriptions on iPhone and iPad. Uninstalling the app does not by itself delete server
        records, so delete your account first if you want it gone.
      </p>

      <h2>Children</h2>
      <p>
        {LUDO_APP_NAME} is intended for people aged 13 and older. It is not directed to children
        under 13 and we do not knowingly collect personal information from them. If you believe a
        child under 13 has an account, email <SupportEmail /> and we will delete it.
      </p>

      <h2>International transfers</h2>
      <p>Our providers may process data in countries other than yours, including outside India.</p>

      <h2>Your rights</h2>
      <p>
        Depending on where you live, you may have rights to access, correct, delete or export your
        data and to withdraw consent. Email <SupportEmail /> and we will respond within 30 days.
      </p>

      <h2>Changes to this policy</h2>
      <p>
        If a future version changes what the app collects or shares, we will update this page and
        the date above before that version is released.
      </p>

      <h2>Contact</h2>
      <p>
        Akhilesh (developer name {LUDO_DEVELOPER}), India · <SupportEmail />
      </p>
    </LegalPage>
  );
}
