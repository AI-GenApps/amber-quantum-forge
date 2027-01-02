import { describe, expect, test } from "bun:test";
import { charadesCategories, impostorCategories } from "@repo/duo-protocol/table";
import charades from "../src/charades-words.json";
import impostor from "../src/impostor-words.json";

const languages = ["en", "es", "pt-BR"] as const;
const plain = (text: string) =>
  text
    .normalize("NFD")
    .toLowerCase()
    .replace(/[^a-z0-9]/g, "");
const categoryNames = {
  en: "Animals,Food and drink,Places,At home,Clothes,Jobs,Travel,Nature,Sports and games,Tools and gadgets",
  es: "Animales,Comida y bebida,Lugares,En casa,Ropa,Trabajos,Viajes,Naturaleza,Deportes y juegos,Herramientas y aparatos",
  "pt-BR":
    "Animais,Comida e bebida,Lugares,Em casa,Roupas,Profissões,Viagem,Natureza,Esportes e jogos,Ferramentas e aparelhos",
};
const charadesNames = {
  en: "Actions,Animals,Jobs,Sports and games,Things,Everyday moments,Feelings",
  es: "Acciones,Animales,Trabajos,Deportes y juegos,Cosas,Momentos cotidianos,Sentimientos",
  "pt-BR": "Ações,Animais,Profissões,Esportes e jogos,Coisas,Momentos do dia a dia,Sentimentos",
};
/** Whole words that must never appear: weapons, drink, gambling, religion and known traps. */
const blocked = {
  en: "gun,knife,sword,bomb,war,beer,wine,rum,casino,dice,poker,church,priest,hospital,drug",
  es: "arma,pistola,cuchillo,espada,bomba,guerra,cerveza,vino,ron,casino,dado,iglesia,cura,hospital,droga,concha,coger,pico,bicho,polla,pinto,cola",
  "pt-BR":
    "arma,pistola,faca,espada,bomba,guerra,cerveja,vinho,rum,cassino,dado,igreja,padre,hospital,droga,bicho,pinto,rapariga",
};

const lists = [
  {
    rows: impostor,
    prefix: "i",
    longest: 16,
    words: 3,
    names: categoryNames,
    counts: Object.fromEntries(impostorCategories.map((category) => [category, 30])),
    order: impostorCategories as readonly string[],
  },
  {
    rows: charades,
    prefix: "c",
    longest: 24,
    words: 5,
    names: charadesNames,
    counts: {
      actions: 60,
      animals: 40,
      jobs: 40,
      sports: 40,
      things: 50,
      moments: 40,
      feelings: 30,
    },
    order: charadesCategories as readonly string[],
  },
];
describe.each(lists)("$prefix word list", ({
  rows,
  prefix,
  longest,
  words,
  names,
  counts,
  order,
}) => {
  test("has the agreed rows per category and stable ids", () => {
    expect(rows).toHaveLength(Object.values(counts).reduce((a, b) => a + b));
    for (const [category, count] of Object.entries(counts))
      expect(rows.filter((row) => row.category === category)).toHaveLength(count);
    expect(new Set(rows.map((row) => row.id)).size).toBe(rows.length);
    for (const row of rows) {
      expect(row.id).toMatch(new RegExp("^" + prefix + "-[a-z]+-\\d\\d$"));
      expect(row.id.split("-")[1]).toBe(row.category);
    }
  });
  test("every row is complete, short, unique and clean in three languages", () => {
    for (const row of rows) {
      expect(Object.keys(row).sort()).toEqual(["category", "en", "es", "id", "pt-BR"]);
      for (const language of languages) {
        const text = row[language];
        expect(text.trim()).toBe(text);
        expect(Array.from(text).length).toBeWithin(1, longest + 1);
        expect(text.split(" ").length).toBeWithin(1, words + 1);
        const name = names[language].split(",")[order.indexOf(row.category)]!;
        expect(plain(text)).not.toBe(plain(name));
        for (const word of text.toLowerCase().split(/[ -]/))
          expect(blocked[language].split(",")).not.toContain(word);
      }
    }
    for (const language of languages) {
      const seen = rows.map((row) => plain(row[language]));
      expect(seen.filter((text, i) => seen.indexOf(text) !== i)).toEqual([]);
    }
  });
});
