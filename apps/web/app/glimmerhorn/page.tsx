import { GLIMMERHORN_APP_NAME, GLIMMERHORN_DEVELOPER, LegalPage, SupportEmail } from "./legal-page";

export const metadata = {
  title: `${GLIMMERHORN_APP_NAME} · Slide the horn, light the way`,
  description: `${GLIMMERHORN_APP_NAME} is a free lane-defence game for iPhone and Android: slide a brass horn-cannon, multiply your glims and topple the Murk.`,
};

export default function GlimmerhornHomePage() {
  return (
    <LegalPage title={`${GLIMMERHORN_APP_NAME}: blow the horn, light the way`}>
      <p>
        {GLIMMERHORN_APP_NAME} is a colourful lane-defence game for iPhone and Android. Slide your
        brass horn-cannon along the bottom of the screen, send glims through the gates that multiply
        them, and topple the tower of the Murk at the top. Play 60 levels across four worlds,
        upgrade your cannon, collect champions and cannon skins, build up the Lantern Isle between
        battles, and take on a new daily challenge every day. The whole game works offline.
      </p>
      <p>
        {GLIMMERHORN_APP_NAME} is free to play, with no ads and no in-app purchases. Coins and gems
        are earned by playing and have no cash value. Going online is optional and adds a cloud copy
        of your progress and a daily leaderboard.
      </p>
      <p>
        {GLIMMERHORN_APP_NAME} is made by {GLIMMERHORN_DEVELOPER}.
      </p>

      <h2>Links</h2>
      <ul>
        <li>
          <a href="/glimmerhorn/privacy">Privacy policy</a>
        </li>
        <li>
          <a href="/glimmerhorn/support">Support and frequently asked questions</a>
        </li>
        <li>
          <a href="/glimmerhorn/delete-account">Delete your account and data</a>
        </li>
        <li>
          Contact: <SupportEmail />
        </li>
      </ul>
    </LegalPage>
  );
}
