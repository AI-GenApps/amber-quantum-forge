import { messages } from "../../../i18n";

/** The card table. The phone app has no poker, so it carries none of these words. */
export const tableText = messages(
  "online/party/messages/table",
  import.meta.env?.VITE_DUO_MOBILE === "true"
    ? ({} as never)
    : {
        pot: "Pot · {n}",
        beforeFlop: "Before the flop",
        chips: "{count} chips · {state}",
        folded: "Folded",
        won: "Won {n}",
        paid: "In {n}",
        hidden: "Hidden cards",
        fold: "Fold",
        call: "Call {n}",
        check: "Check",
        amount: "Raise amount",
        raiseTo: "Raise to {n}",
      },
);
