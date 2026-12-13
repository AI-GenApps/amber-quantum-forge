import { t } from "../strings";
import { Diagram } from "./Diagram";
import { STEP_DIAGRAMS, type STEP_KEYS } from "./steps";

type Key = (typeof STEP_KEYS)[number];

const text = (key: Key, part: "title" | "body"): string => {
  switch (`${key}.${part}`) {
    case "step1.title":
      return t("howto.step1.title");
    case "step1.body":
      return t("howto.step1.body");
    case "step2.title":
      return t("howto.step2.title");
    case "step2.body":
      return t("howto.step2.body");
    case "step3.title":
      return t("howto.step3.title");
    case "step3.body":
      return t("howto.step3.body");
    case "step4.title":
      return t("howto.step4.title");
    default:
      return t("howto.step4.body");
  }
};

export const stepTitle = (key: Key): string => text(key, "title");

/** One rule: diagram, heading and a short explanation. */
export function HowToStep({ step }: { readonly step: Key }) {
  return (
    <article class="df-step">
      <Diagram parts={STEP_DIAGRAMS[step]} caption={stepTitle(step)} />
      <h2 class="df-subtitle">{stepTitle(step)}</h2>
      <p class="df-body">{text(step, "body")}</p>
    </article>
  );
}
