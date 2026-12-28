import type { Challenge } from "./content-types";

export const CHALLENGES: readonly Challenge[] = [
    {
        id: "riv-01",
        title: "Harbour Lunch",
        client: "Mireille Vasseur",
        brief: "Sunny lunch on the quay. Keep it airy, with shade.",
        rules: [
            { kind: "max-warmth", value: 2, label: "Warmth 2 max" },
            { kind: "needs-shade", label: "Shade" },
        ],
    },
    {
        id: "riv-02",
        title: "Provençal Market",
        client: "Camille Rosier",
        brief: "A light market morning. Add orange to the look.",
        rules: [
            { kind: "max-warmth", value: 3, label: "Warmth 3 max" },
            { kind: "needs-colour", value: "orange", label: "Orange" },
        ],
    },
    {
        id: "riv-03",
        title: "Blue-Hour Supper",
        client: "Simone Laurent",
        brief: "Blue-hour marina supper. Four polished pieces, light layers.",
        rules: [
            { kind: "max-warmth", value: 2, label: "Warmth 2 max" },
            { kind: "minimum-polished", value: 4, label: "Polished 4+" },
        ],
    },
    {
        id: "riv-04",
        title: "Café Terrace",
        client: "Lucie Moreau",
        brief: "A quiet café stop. Keep it cool and bring a touch of mint.",
        rules: [
            { kind: "max-warmth", value: 2, label: "Warmth 2 max" },
            { kind: "needs-colour", value: "mint", label: "Mint" },
        ],
    },
    {
        id: "riv-05",
        title: "Golden Promenade",
        client: "Élodie Perrin",
        brief: "An evening stroll by the palms. Add shade and polish.",
        rules: [
            { kind: "needs-shade", label: "Shade" },
            { kind: "minimum-polished", value: 4, label: "Polished 4+" },
        ],
    },
    {
        id: "riv-06",
        title: "Sunset Sail",
        client: "Noémie Faure",
        brief: "A bright sail at sundown. Keep layers light and warm in colour.",
        rules: [
            { kind: "max-warmth", value: 2, label: "Warmth 2 max" },
            { kind: "needs-colour", value: "orange", label: "Orange" },
        ],
    },
];

export const CHALLENGE = CHALLENGES[0];
