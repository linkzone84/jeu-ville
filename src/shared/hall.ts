/**
 * Le hall de la résidence — dimensions, décor et points d'apparition.
 * Partagé entre le serveur (qui borne les déplacements) et le client (qui dessine),
 * pour qu'il n'y ait jamais deux vérités différentes.
 */

/** Grille isométrique du hall : x de 0 à 11 (gauche → droite), y de 0 à 9 (fond → avant). */
export const HALL = {
  width: 12,
  height: 10,
  /** zone où l'on peut marcher (les bords sont occupés par les murs) */
  minX: 1,
  maxX: 10,
  minY: 1,
  maxY: 8,
} as const;

export type DecorKind =
  | "counter"
  | "mailbox"
  | "plant"
  | "bench"
  | "depot"
  | "colis"
  | "cheminee"
  | "canape"
  | "fauteuil"
  | "table"
  | "lampe"
  | "bibliotheque"
  | "piano"
  | "arbre"
  | "board"
  | "lift";

export interface Decor {
  kind: DecorKind;
  x: number;
  y: number;
  /** Pour les objets de mur : de quel mur il s'agit. Absent = posé au sol. */
  mur?: "gauche" | "droite";
}

/** Le mobilier : une pièce pleine. Rien n'est nommé à l'écran — comme sur la référence. */
export const DECOR: Decor[] = [
  { kind: "cheminee", x: 1, y: 1 },
  { kind: "counter", x: 2, y: 2 },
  { kind: "mailbox", x: 5, y: 1 },
  { kind: "plant", x: 4, y: 1 },
  { kind: "bibliotheque", x: 1, y: 3 },
  { kind: "arbre", x: 9, y: 2 },
  { kind: "colis", x: 10, y: 3 },
  { kind: "canape", x: 5, y: 4 },
  { kind: "table", x: 6, y: 5 },
  { kind: "fauteuil", x: 7, y: 4 },
  { kind: "lampe", x: 3, y: 4 },
  { kind: "lampe", x: 8, y: 5 },
  { kind: "bench", x: 5, y: 6 },
  { kind: "bench", x: 7, y: 6 },
  { kind: "piano", x: 1, y: 6 },
  { kind: "arbre", x: 2, y: 8 },
  { kind: "plant", x: 10, y: 7 },
  { kind: "depot", x: 10, y: 9 },
  { kind: "board", x: 0, y: 4, mur: "gauche" },
  { kind: "lift", x: 9, y: 0, mur: "droite" },
];

/** Arrivées : on apparaît près de l'entrée, en bas, pour se voir tout de suite. */
export const SPAWNS: Array<[number, number]> = [
  [6, 8],
  [5, 8],
  [7, 8],
  [4, 8],
  [8, 8],
  [6, 7],
  [5, 7],
  [7, 7],
  [4, 7],
  [8, 7],
  [3, 8],
  [9, 8],
];
