import { LegalPage, LUDO_APP_NAME, LUDO_DEVELOPER, SupportEmail } from "./legal-page";

export const metadata = {
  title: `${LUDO_APP_NAME} · Classic and Quick Ludo`,
  description: `${LUDO_APP_NAME} is a Ludo board game for Android, iPhone and iPad: play the computer, friends on one phone, or other players online.`,
};

export default function LudoHomePage() {
  return (
    <LegalPage title={`${LUDO_APP_NAME}: Ludo, reimagined`}>
      <p>
        {LUDO_APP_NAME} is a fast, colourful take on the classic race-and-capture board game for
        Android, iPhone and iPad. Roll the dice, bring your tokens out of the yard, capture your
        rivals and be the first to get home. Play the computer at three skill levels, share one
        phone with friends, or play other people online, in the Classic or the shorter Quick rules.
        Earn XP and daily rewards, collect dice, token and board themes, and watch an optional
        rewarded video for a bonus. The game is free to play and contains optional in-app purchases
        and optional rewarded ads. Coins and diamonds are virtual items with no cash value.
      </p>
      <p>
        {LUDO_APP_NAME} is made by {LUDO_DEVELOPER}.
      </p>

      <h2>Links</h2>
      <ul>
        <li>
          <a href="/ludo/privacy">Privacy policy</a>
        </li>
        <li>
          <a href="/ludo/support">Support and frequently asked questions</a>
        </li>
        <li>
          <a href="/ludo/delete-account">Delete your account and data</a>
        </li>
        <li>
          Contact: <SupportEmail />
        </li>
      </ul>
    </LegalPage>
  );
}
