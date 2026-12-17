export type CakeTheme = {
    id: string;
    name: string;
    speedBonus: number;
    cake: {
        outline: number;
        sponge: number;
        filling: number;
        icing: number;
        berry: number;
        leaf: number;
        sprinkles: readonly number[];
    };
    stage: {
        skyTop: number;
        skyBottom: number;
        hill: number;
        awning: number;
        awningStripe: number;
        counter: number;
        glow: number;
    };
};

export const cakeThemes = [
    {
        id: "berry-bakery",
        name: "Berry Bakery",
        speedBonus: 0,
        cake: {
            outline: 0x823653,
            sponge: 0xffd6a6,
            filling: 0xef6f97,
            icing: 0xff9cbf,
            berry: 0xe0385f,
            leaf: 0x51a070,
            sprinkles: [0xfff2b4, 0x82dcc1, 0xf0607f],
        },
        stage: { skyTop: 0x37bec6, skyBottom: 0x9af4de, hill: 0xffb9b8, awning: 0xf684ae, awningStripe: 0xffebd2, counter: 0xffcbdc, glow: 0x40cbca },
    },
    {
        id: "choco-cafe",
        name: "Choco Cafe",
        speedBonus: 0.2,
        cake: {
            outline: 0x5c3730,
            sponge: 0xe6a769,
            filling: 0x915237,
            icing: 0xf6c47e,
            berry: 0xdb5255,
            leaf: 0x53945f,
            sprinkles: [0xffe7a6, 0xff9297, 0x82d2b7],
        },
        stage: { skyTop: 0x724b50, skyBottom: 0xe3a870, hill: 0xa96d60, awning: 0x75454a, awningStripe: 0xf4c782, counter: 0x9d5d4b, glow: 0xf5b95d },
    },
    {
        id: "blueberry-lagoon",
        name: "Blueberry Lagoon",
        speedBonus: 0.4,
        cake: {
            outline: 0x604a91,
            sponge: 0xffdca5,
            filling: 0xa0c5f2,
            icing: 0xa7dee2,
            berry: 0xec6995,
            leaf: 0x67ad7d,
            sprinkles: [0xff8c9f, 0xffdf69, 0x9494ee],
        },
        stage: { skyTop: 0x648fc8, skyBottom: 0xa5e6e4, hill: 0x92b9df, awning: 0x6767bb, awningStripe: 0xffecc5, counter: 0xa7d8dc, glow: 0x68d5df },
    },
    {
        id: "citrus-grove",
        name: "Citrus Grove",
        speedBonus: 0.55,
        cake: {
            outline: 0x6f5a31,
            sponge: 0xffdf9b,
            filling: 0xf5a64e,
            icing: 0xffef9b,
            berry: 0xec694b,
            leaf: 0x5d9b56,
            sprinkles: [0xfff5cf, 0x85cf72, 0xff9c5d],
        },
        stage: { skyTop: 0x91cf69, skyBottom: 0xf2e786, hill: 0xc2d77c, awning: 0xf5a548, awningStripe: 0xfff3c6, counter: 0xffdd79, glow: 0xffbd43 },
    },
    {
        id: "tropical-parfait",
        name: "Tropical Parfait",
        speedBonus: 0.7,
        cake: {
            outline: 0x774433,
            sponge: 0xf7c88a,
            filling: 0xf37d91,
            icing: 0x75d7b2,
            berry: 0xea565b,
            leaf: 0x368f65,
            sprinkles: [0xffe990, 0x7ee5d2, 0xffa8ac],
        },
        stage: { skyTop: 0x16b8b7, skyBottom: 0xf4a16e, hill: 0xffbd75, awning: 0xe76d68, awningStripe: 0xffe9ad, counter: 0xffb27a, glow: 0x52e1c1 },
    },
    {
        id: "moonlight-macaron",
        name: "Moonlight Macaron",
        speedBonus: 0.85,
        cake: {
            outline: 0x413960,
            sponge: 0xf2d9ff,
            filling: 0x9c87e8,
            icing: 0xb8d5ff,
            berry: 0xf08ab6,
            leaf: 0x7bbaaa,
            sprinkles: [0xffe8ff, 0x9be7fa, 0xffbd78],
        },
        stage: { skyTop: 0x312f77, skyBottom: 0x917fc9, hill: 0x655ba0, awning: 0x6252a8, awningStripe: 0xe5d9ff, counter: 0x8278c1, glow: 0xffd889 },
    },
    {
        id: "winter-sugar",
        name: "Winter Sugar",
        speedBonus: 1,
        cake: {
            outline: 0x49738e,
            sponge: 0xffedd4,
            filling: 0x9ddce4,
            icing: 0xe4f8ff,
            berry: 0xf1849f,
            leaf: 0x72bfa8,
            sprinkles: [0xffffff, 0x99dfff, 0xffc77a],
        },
        stage: { skyTop: 0x7bbddd, skyBottom: 0xe6f6ff, hill: 0xb4deec, awning: 0x8fcfe8, awningStripe: 0xffffff, counter: 0xd6eff8, glow: 0x84d8ed },
    },
    {
        id: "rose-garden",
        name: "Rose Garden",
        speedBonus: 1.15,
        cake: {
            outline: 0x71394e,
            sponge: 0xffd5b9,
            filling: 0xe984a9,
            icing: 0xffb4cc,
            berry: 0xc73b68,
            leaf: 0x4f9c75,
            sprinkles: [0xfff0d1, 0x88d5b3, 0xf47d9e],
        },
        stage: { skyTop: 0xb673a2, skyBottom: 0xffd6b0, hill: 0xf0a3b9, awning: 0xb85b81, awningStripe: 0xffefd9, counter: 0xffc4d7, glow: 0x7de0c4 },
    },
] as const satisfies readonly CakeTheme[];

export type CakeThemeId = (typeof cakeThemes)[number]["id"];
export const defaultCakeThemeId: CakeThemeId = cakeThemes[0].id;

export function isCakeThemeId(value: unknown): value is CakeThemeId {
    for (const theme of cakeThemes) {
        if (theme.id === value) return true;
    }
    return false;
}

export function themeById(id: string): CakeTheme {
    return cakeThemes.find((theme) => theme.id === id) ?? cakeThemes[0];
}

export function nextOwnedTheme(currentId: string, owned: Record<string, true>): CakeThemeId {
    const unlocked = cakeThemes.filter((theme) => theme.id === defaultCakeThemeId || owned[theme.id] === true);
    const currentIndex = unlocked.findIndex((theme) => theme.id === currentId);
    const unlockedCount = unlocked.size();
    return unlocked[(currentIndex + 1 + unlockedCount) % unlockedCount]?.id ?? defaultCakeThemeId;
}
