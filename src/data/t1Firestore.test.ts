import { describe, expect, it } from "vitest";
import {
  corpsT1,
  dossierT1Vide,
  enDossierT1,
  fusionneT1,
  idT1,
} from "./t1Firestore";

describe("le dossier T1", () => {
  it("a le même identifiant que le dossier train de la ligue", () => {
    expect(idT1("123", 40)).toBe("123_S40");
    expect(idT1("nom:EHPAD WRGS", 40)).toBe("nom-ehpad-wrgs_S40");
  });

  it("relit exactement ce qu’il écrit", () => {
    const d = {
      valeurs: { u1: 12_500_000 },
      noms: { u1: "Zoé" },
      importeAt: 42,
    };
    const corps = corpsT1("A", 40, d);
    expect(Object.keys(corps).sort()).toEqual([
      "alliance",
      "ligue",
      "noms",
      "valeurs",
    ]);
    expect(
      enDossierT1({ ...corps, importeAt: { toMillis: () => 42 } }),
    ).toEqual(d);
  });

  it("ignore ce qui est illisible, sans lever", () => {
    expect(
      enDossierT1({ valeurs: { u: "abc", v: 3 }, noms: "x", importeAt: 5 }),
    ).toEqual({
      valeurs: { v: 3 },
      noms: {},
      importeAt: null,
    });
  });

  it("fusionne un import : un joueur absent du fichier garde sa valeur", () => {
    const actuel = {
      valeurs: { a: 1, b: 2 },
      noms: { a: "A", b: "B" },
      importeAt: 9,
    };
    expect(fusionneT1(actuel, { b: 20, c: 30 }, { b: "B2", c: "C" })).toEqual({
      valeurs: { a: 1, b: 20, c: 30 },
      noms: { a: "A", b: "B2", c: "C" },
      importeAt: 9,
    });
    expect(fusionneT1(dossierT1Vide(), {}, {})).toEqual(dossierT1Vide());
  });
});
