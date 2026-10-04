/**
 * Le dessin du hall : sol, murs, meubles, personnages.
 * Tout est tracé à la main à partir de formes simples — aucune image à charger, et rien
 * d'emprunté à un jeu existant : notre sol, nos murs, nos meubles, nos bonshommes.
 *
 * Repère : une tuile est un losange de 64 sur 32. L'origine (OX, OY) est posée au démarrage
 * en fonction de la taille de la fenêtre.
 */
import Phaser from "phaser";
import { HALL, type Decor } from "../shared/hall.js";

export const TUILE_L = 64;
export const TUILE_H = 32;
/** Hauteur des murs : assez haute pour qu'on se sente dans une pièce, pas dans un couloir. */
export const HAUTEUR_MUR = 96;

let OX = 470;
let OY = 96;

export const poserOrigine = (x: number, y: number) => {
  OX = x;
  OY = y;
};

export const iso = (x: number, y: number): [number, number] => [
  OX + (x - y) * (TUILE_L / 2),
  OY + (x + y) * (TUILE_H / 2),
];

export const tuile = (sx: number, sy: number): [number, number] => {
  const dx = (sx - OX) / (TUILE_L / 2);
  const dy = (sy - OY) / (TUILE_H / 2);
  return [Math.round((dx + dy) / 2), Math.round((dy - dx) / 2)];
};

const p = (x: number, y: number) => new Phaser.Math.Vector2(x, y);

export const losange = (cx: number, cy: number, l = TUILE_L, h = TUILE_H) => [
  p(cx, cy - h / 2),
  p(cx + l / 2, cy),
  p(cx, cy + h / 2),
  p(cx - l / 2, cy),
];

/** Peu de couleurs, franches : c'est le style en aplats qui a été choisi. */
export const C = {
  sol: [0xf4ebd8, 0xe7dabd],
  solLigne: 0xcbb896,
  tapis: 0xd9b8b0,
  tapisLigne: 0xb08d86,
  mur: 0xdcebe4,
  murLigne: 0xa6c6bb,
  murBas: 0xc5dad2,
  plinthe: 0x7f9f94,
  dehors: 0x27313c,
  contour: 0x2b2f36,
};

/** Une face : on la remplit, puis on la cerne. C'est le trait qui donne l'aspect dessiné. */
function face(
  g: Phaser.GameObjects.Graphics,
  points: Phaser.Math.Vector2[],
  couleur: number,
  trait = C.contour,
  epaisseur = 1,
) {
  g.fillStyle(couleur, 1);
  g.fillPoints(points, true);
  if (trait !== undefined) {
    g.lineStyle(epaisseur, trait, 0.55);
    g.strokePoints(points, true);
  }
}

/**
 * Un volume posé sur une tuile : dessus clair, deux faces visibles.
 * `h` est la hauteur en pixels écran.
 */
export function volume(
  g: Phaser.GameObjects.Graphics,
  cx: number,
  cy: number,
  h: number,
  c: { dessus: number; face: number; cote: number },
) {
  face(
    g,
    [p(cx - TUILE_L / 2, cy), p(cx, cy + TUILE_H / 2), p(cx, cy + TUILE_H / 2 - h), p(cx - TUILE_L / 2, cy - h)],
    c.cote,
  );
  face(
    g,
    [p(cx + TUILE_L / 2, cy), p(cx, cy + TUILE_H / 2), p(cx, cy + TUILE_H / 2 - h), p(cx + TUILE_L / 2, cy - h)],
    c.face,
  );
  face(g, losange(cx, cy - h), c.dessus);
}

/** Un petit cube posé sur un volume : sert pour les colis, les coussins, les détails. */
function cube(
  g: Phaser.GameObjects.Graphics,
  cx: number,
  cy: number,
  taille: number,
  couleur: number,
) {
  const l = taille;
  const h = taille * 0.62;
  face(
    g,
    [p(cx - l / 2, cy - h / 2), p(cx, cy), p(cx, cy - h), p(cx - l / 2, cy - h / 2 - h)],
    Phaser.Display.Color.IntegerToColor(couleur).darken(12).color,
  );
  face(
    g,
    [p(cx + l / 2, cy - h / 2), p(cx, cy), p(cx, cy - h), p(cx + l / 2, cy - h / 2 - h)],
    couleur,
  );
  face(g, losange(cx, cy - h, l, h), Phaser.Display.Color.IntegerToColor(couleur).lighten(14).color);
}

/* ------------------------------------------------------------------ *
 * La pièce : le sol, le tapis, les deux murs du fond.
 * ------------------------------------------------------------------ */

/** Le sol carrelé, le tapis du milieu, et le vide sombre tout autour. */
export function sol(g: Phaser.GameObjects.Graphics) {
  g.fillStyle(C.dehors, 1);
  g.fillRect(-6000, -6000, 12000, 12000);

  for (let y = 0; y < HALL.height; y++) {
    for (let x = 0; x < HALL.width; x++) {
      const [cx, cy] = iso(x, y);
      g.fillStyle(C.sol[(x + y) % 2], 1);
      g.fillPoints(losange(cx, cy), true);
      g.lineStyle(1, C.solLigne, 0.75);
      g.strokePoints(losange(cx, cy), true);
    }
  }

  // Le tapis : l'endroit où l'on se croise, marqué au sol comme dans un vrai hall.
  for (let y = 3; y <= 5; y++) {
    for (let x = 4; x <= 7; x++) {
      const [cx, cy] = iso(x, y);
      g.fillStyle(C.tapis, 0.85);
      g.fillPoints(losange(cx, cy - 1), true);
      g.lineStyle(1, C.tapisLigne, 0.9);
      g.strokePoints(losange(cx, cy - 1), true);
    }
  }
}

/**
 * Un panneau de mur : on part du bord de la tuile (A) jusqu'à l'autre bord (B),
 * et on monte de la hauteur voulue. Les murs sont verticaux, donc « monter » = retirer
 * des pixels en y, ce qui reste vrai même sur un mur oblique à l'écran.
 */
function panneau(g: Phaser.GameObjects.Graphics, cx: number, cy: number, cote: "gauche" | "droite") {
  const A = cote === "droite" ? p(cx, cy - TUILE_H / 2) : p(cx - TUILE_L / 2, cy);
  const B = cote === "droite" ? p(cx + TUILE_L / 2, cy) : p(cx, cy - TUILE_H / 2);
  const haut = (q: Phaser.Math.Vector2, h: number) => p(q.x, q.y - h);

  face(g, [A, B, haut(B, HAUTEUR_MUR), haut(A, HAUTEUR_MUR)], C.mur);
  face(g, [A, B, haut(B, 28), haut(A, 28)], C.murBas, C.murLigne);
  g.lineStyle(2, C.plinthe, 1);
  g.lineBetween(A.x, A.y, B.x, B.y);
}

/** Les deux murs du fond, qui se rejoignent dans le coin. */
export function murs(g: Phaser.GameObjects.Graphics) {
  for (let x = 0; x < HALL.width; x++) {
    const [cx, cy] = iso(x, 0);
    panneau(g, cx, cy, "droite");
  }
  for (let y = 0; y < HALL.height; y++) {
    const [cx, cy] = iso(0, y);
    panneau(g, cx, cy, "gauche");
  }
}

/** Un objet posé SUR le mur (tableau, portes d'ascenseur) : position en long, hauteur en haut. */
export function objetMur(
  g: Phaser.GameObjects.Graphics,
  d: Decor,
  dessine: (
    q: (long: number, haut: number) => Phaser.Math.Vector2,
    mur: Phaser.GameObjects.Graphics,
  ) => void,
) {
  const [cx, cy] = iso(d.x, d.y);
  const cote = d.mur === "gauche" ? "gauche" : "droite";
  const A = cote === "droite" ? p(cx, cy - TUILE_H / 2) : p(cx - TUILE_L / 2, cy);
  const B = cote === "droite" ? p(cx + TUILE_L / 2, cy) : p(cx, cy - TUILE_H / 2);
  // q(long, haut) : long de 0 (bord A) à 1 (bord B), haut en pixels au-dessus du sol.
  const q = (long: number, haut: number) =>
    p(A.x + (B.x - A.x) * long, A.y + (B.y - A.y) * long - haut);
  dessine(q, g);
}

/* ------------------------------------------------------------------ *
 * Le mobilier posé au sol.
 * ------------------------------------------------------------------ */

const BOIS = { dessus: 0xd9ab6b, face: 0xb8863f, cote: 0x94682c };
const METAL = { dessus: 0xdbe3ea, face: 0xb3bfca, cote: 0x93a1ad };
const TISSU = { dessus: 0xe4c19a, face: 0xc79b6b, cote: 0xa87c4d };
const VERDURE = { base: 0x6cae52, clair: 0x8cc96e, sombre: 0x4e8438 };
const TERRE = { dessus: 0xd08a5e, face: 0xb06f45, cote: 0x8f5732 };

/** Un point sur une face visible d'un volume : t de 0 (coin extérieur) à 1 (coin avant), u = hauteur. */
function surFace(cx: number, cy: number, cote: "gauche" | "droite", t: number, u: number) {
  const A = cote === "gauche" ? p(cx - TUILE_L / 2, cy) : p(cx + TUILE_L / 2, cy);
  const B = p(cx, cy + TUILE_H / 2);
  return p(A.x + (B.x - A.x) * t, A.y + (B.y - A.y) * t - u);
}

/** Le mobilier posé au sol : chaque meuble est dessiné à la main, selon ce qu'il est. */
export function meuble(g: Phaser.GameObjects.Graphics, d: Decor) {
  const [cx, cy] = iso(d.x, d.y);

  switch (d.kind) {
    case "counter": {
      // le comptoir : le meuble où l'on achète, donc il doit se voir tout de suite
      volume(g, cx, cy, 26, BOIS);
      volume(g, cx, cy - 26, 7, { dessus: 0xefd39d, face: 0xd0a367, cote: 0xb3874f });
      for (const t of [0.35, 0.65]) {
        g.lineStyle(1, 0x7d5620, 0.5);
        const a = surFace(cx, cy, "droite", t, 4);
        const b = surFace(cx, cy, "droite", t, 22);
        g.lineBetween(a.x, a.y, b.x, b.y);
      }
      cube(g, cx + 16, cy - 33, 14, 0xe3e8ec); // la caisse
      g.fillStyle(0xe8b83f, 1); // la clochette
      g.fillCircle(cx - 16, cy - 36, 4);
      break;
    }
    case "mailbox": {
      // les boîtes aux lettres : métal, trois logements, on voit les fentes
      volume(g, cx, cy, 46, METAL);
      for (const t of [0.22, 0.5, 0.78]) {
        const a = surFace(cx, cy, "droite", t, 26);
        const b = surFace(cx, cy, "droite", t, 34);
        g.lineStyle(3, 0x5f6b76, 0.85);
        g.lineBetween(a.x, a.y, b.x, b.y);
        const c = surFace(cx, cy, "droite", t, 12);
        g.fillStyle(0xf3f6f9, 0.7);
        g.fillCircle(c.x, c.y, 2);
      }
      break;
    }
    case "depot": {
      // le dépôt : là où arrivent les colis. Des étagères et deux cartons qui attendent.
      volume(g, cx, cy, 40, BOIS);
      g.lineStyle(2, 0x7d5620, 0.5);
      const e1a = surFace(cx, cy, "droite", 0.1, 20);
      const e1b = surFace(cx, cy, "droite", 0.9, 20);
      g.lineBetween(e1a.x, e1a.y, e1b.x, e1b.y);
      cube(g, cx - 12, cy - 42, 16, 0xd9b183);
      cube(g, cx + 10, cy - 46, 13, 0xc9a172);
      break;
    }
    case "bench": {
      // le banc : une assise et un dossier, pour s'asseoir et discuter
      volume(g, cx, cy, 18, TISSU);
      face(
        g,
        [
          p(cx - TUILE_L / 2, cy - 18),
          p(cx, cy - 18 - TUILE_H / 2),
          p(cx, cy - 18 - TUILE_H / 2 - 20),
          p(cx - TUILE_L / 2, cy - 38),
        ],
        TISSU.cote,
      );
      break;
    }
    case "plant": {
      // une plante : un pot, une tige, des feuilles
      volume(g, cx, cy, 14, TERRE);
      g.fillStyle(0x5c9445, 1);
      g.fillRect(cx - 1, cy - 40, 3, 26);
      const feuilles: Array<[number, number, number]> = [
        [-10, -34, 9],
        [8, -30, 8],
        [0, -46, 10],
      ];
      for (const [dx, dy, r] of feuilles) {
        g.fillStyle(VERDURE.sombre, 1);
        g.fillCircle(cx + dx, cy + dy + 2, r);
        g.fillStyle(VERDURE.clair, 1);
        g.fillCircle(cx + dx - 1, cy + dy, r - 2);
      }
      break;
    }
  }
}

/** Les objets posés SUR un mur : le tableau du jour et les portes de l'ascenseur. */
export function objetDeMur(g: Phaser.GameObjects.Graphics, d: Decor) {
  objetMur(g, d, (q, m) => {
    const cadre = (l0: number, l1: number, h0: number, h1: number, couleur: number) =>
      face(m, [q(l0, h0), q(l1, h0), q(l1, h1), q(l0, h1)], couleur);

    if (d.kind === "board") {
      cadre(0.08, 0.92, 40, 88, 0x8a6b45); // le cadre
      cadre(0.14, 0.86, 46, 82, 0xfdfaf2); // la surface
      m.lineStyle(2, 0x9aa3ad, 0.8);
      for (const h of [72, 64, 56]) {
        const a = q(0.22, h);
        const b = q(0.64, h);
        m.lineBetween(a.x, a.y, b.x, b.y);
      }
    }

    if (d.kind === "lift") {
      cadre(0.06, 0.94, 6, 94, 0x9aa6b1); // le cadre métallique
      cadre(0.12, 0.48, 12, 86, 0xd9e1e8); // la porte de gauche
      cadre(0.52, 0.88, 12, 86, 0xccd5dd); // la porte de droite
      cadre(0.40, 0.60, 70, 92, 0x3f4a55); // l'afficheur
      const v = q(0.5, 78);
      m.fillStyle(0xe8b83f, 1);
      m.fillCircle(v.x, v.y, 3);
    }
  });
}

/* ------------------------------------------------------------------ *
 * Les gens : des bonshommes, pas des poteaux.
 * ------------------------------------------------------------------ */

export interface Couleurs {
  peau: number;
  cheveux: number;
  haut: number;
  bas: number;
  chaussures: number;
}

const PEAUX = [0xf0c9a4, 0xdba97b, 0xb87f52, 0x8b5a34];

/** Les couleurs d'un joueur : tirées de son numéro d'arrivée, donc stables pour lui. */
export function couleursJoueur(hue: number): Couleurs {
  const teinte = (((hue % 360) + 360) % 360) / 360;
  const teinte2 = (teinte + 0.08) % 1;
  const tirer = (t: number, s: number, v: number) => {
    const c = Phaser.Display.Color.HSVToRGB(t, s, v) as Phaser.Types.Display.ColorObject;
    return Phaser.Display.Color.GetColor(c.r, c.g, c.b);
  };
  return {
    peau: PEAUX[Math.abs(Math.round(hue)) % PEAUX.length],
    cheveux: tirer(teinte, 0.35, 0.35),
    haut: tirer(teinte, 0.62, 0.94),
    bas: tirer(teinte2, 0.45, 0.62),
    chaussures: 0x3b3f46,
  };
}

/** Le bonhomme, les pieds à l'origine. Grosse tête, petit corps : c'est ce qui donne le style. */
export function personnage(g: Phaser.GameObjects.Graphics, c: Couleurs) {
  g.fillStyle(0x101820, 0.22); // l'ombre au sol
  g.fillEllipse(0, 0, 30, 12);

  g.fillStyle(c.bas, 1); // les jambes
  g.fillRect(-10, -18, 8, 18);
  g.fillRect(2, -18, 8, 18);
  g.fillStyle(c.chaussures, 1); // les chaussures
  g.fillRect(-11, -6, 10, 6);
  g.fillRect(1, -6, 10, 6);

  g.fillStyle(c.haut, 1); // le corps, cerné d'un trait sombre
  g.fillRoundedRect(-12, -36, 24, 20, 5);
  g.lineStyle(1.5, 0x2b2f36, 0.55);
  g.strokeRoundedRect(-12, -36, 24, 20, 5);

  g.fillStyle(c.haut, 1); // les bras
  g.fillRoundedRect(-17, -35, 6, 16, 3);
  g.fillRoundedRect(11, -35, 6, 16, 3);
  g.fillStyle(c.peau, 1); // les mains
  g.fillRoundedRect(-17, -22, 6, 7, 3);
  g.fillRoundedRect(11, -22, 6, 7, 3);

  g.fillStyle(c.peau, 1); // la tête
  g.fillRoundedRect(-11, -57, 22, 22, 6);
  g.lineStyle(1.5, 0x2b2f36, 0.5);
  g.strokeRoundedRect(-11, -57, 22, 22, 6);

  g.fillStyle(c.cheveux, 1); // les cheveux et la mèche
  g.fillRoundedRect(-12, -60, 24, 12, 5);
  g.fillRoundedRect(-12, -56, 6, 12, 3);
  g.fillRoundedRect(6, -56, 6, 10, 3);

  g.fillStyle(0x2b2f36, 1); // les yeux et la bouche
  g.fillRect(-6, -47, 4, 4);
  g.fillRect(2, -47, 4, 4);
  g.fillRect(-3, -38, 6, 2);
}
