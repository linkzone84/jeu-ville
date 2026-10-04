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

export type DecorKind = "counter" | "mailbox" | "plant" | "bench" | "board" | "lift" | "depot";

export interface Decor {
  kind: DecorKind;
  x: number;
  y: number;
  label?: string;
  /** Pour les objets de mur : de quel mur il s'agit. Absent = posé au sol. */
  mur?: "gauche" | "droite";
}

/** Le mobilier du hall. Le serveur ne s'en sert pas encore (pas de collision), le client le dessine. */
export const DECOR: Decor[] = [
  { kind: "counter", x: 2, y: 2, label: "Comptoir" },
  { kind: "mailbox", x: 5, y: 1, label: "Boîtes aux lettres" },
  { kind: "depot", x: 10, y: 9, label: "Dépôt" },
  { kind: "board", x: 0, y: 4, mur: "gauche", label: "Tableau du jour" },
  { kind: "lift", x: 9, y: 0, mur: "droite", label: "Ascenseur" },
  { kind: "plant", x: 3, y: 6 },
  { kind: "plant", x: 8, y: 6 },
  { kind: "bench", x: 6, y: 5, label: "Banc" },
  { kind: "bench", x: 7, y: 5 },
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
