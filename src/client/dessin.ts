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

/** La palette : bois chauds, crème chaud, laine rouge, laiton. Rien de bleuté, tout est réchauffé. */
export const C = {
  sol: [0x8a5f36, 0x7d5530],
  solLigne: 0x5f3f22,
  tapis: 0x8c2f22,
  tapisLigne: 0xc9a24a,
  mur: 0xe3cf9f,
  murLigne: 0xb99b66,
  murBas: 0xd0b781,
  plinthe: 0x6f4a26,
  dehors: 0x241a12,
  contour: 0x3a2415,
  feu: 0xe8b04c,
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
  ombre(g, cx, cy, TUILE_L * 0.86, TUILE_H * 0.7);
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

/** L'ombre de contact : courte et nette. C'est elle qui pose un objet au sol. */
export function ombre(g: Phaser.GameObjects.Graphics, cx: number, cy: number, l = 46, h = 15) {
  g.fillStyle(0x1d1207, 0.32);
  g.fillEllipse(cx, cy, l, h);
}

/** Un halo de lumière chaude : le feu d'une cheminée, une lampe. Cercles concentriques. */
export function halo(g: Phaser.GameObjects.Graphics, cx: number, cy: number, r: number) {
  for (let i = 6; i >= 1; i--) {
    g.fillStyle(C.feu, 0.04 * i);
    g.fillEllipse(cx, cy, 2 * r * (i / 6), r * (i / 6));
  }
}

/* ------------------------------------------------------------------ *
 * La pièce : le sol, le tapis, les deux murs du fond.
 * ------------------------------------------------------------------ */

/** Le sol carrelé, le tapis du milieu, et le vide sombre tout autour. */
export function sol(g: Phaser.GameObjects.Graphics) {
  g.fillStyle(C.dehors, 1);
  g.fillRect(-6000, -6000, 12000, 12000);

  // Le sol continue au-delà des murs : un anneau de parquet plus sombre, comme une pièce
  // éclairée au centre. Sans lui, la pièce flottait dans du noir.
  for (let y = -3; y < HALL.height + 3; y++) {
    for (let x = -3; x < HALL.width + 3; x++) {
      if (x >= 0 && x < HALL.width && y >= 0 && y < HALL.height) continue;
      const [cx, cy] = iso(x, y);
      const bord = x < -1 || y < -1 || x > HALL.width || y > HALL.height;
      g.fillStyle(bord ? 0x4a2f1a : 0x6b4423, 1);
      g.fillPoints(losange(cx, cy), true);
    }
  }

  // Le parquet : des lattes longues de deux cases, joints sombres. Le bois, ça réchauffe tout.
  for (let y = 0; y < HALL.height; y++) {
    for (let x = 0; x < HALL.width; x++) {
      const [cx, cy] = iso(x, y);
      g.fillStyle(C.sol[(x + Math.floor(y / 2)) % 2], 1);
      g.fillPoints(losange(cx, cy), true);
      g.lineStyle(1, C.solLigne, 0.4);
      g.strokePoints(losange(cx, cy), true);
    }
  }

  // Le tapis du salon : laine rouge à bordure dorée — c'est là qu'on se croise.
  for (let y = 3; y <= 5; y++) {
    for (let x = 4; x <= 7; x++) {
      const [cx, cy] = iso(x, y);
      const bord = x === 4 || x === 7 || y === 3 || y === 5;
      g.fillStyle(bord ? C.tapisLigne : C.tapis, 1);
      g.fillPoints(losange(cx, cy), true);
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

const BOIS = { dessus: 0xc58b4a, face: 0x9c6531, cote: 0x7d4f26 };
const BOIS_SOMBRE = { dessus: 0x8a5a2e, face: 0x6b4423, cote: 0x53331a };
const METAL = { dessus: 0xbfb6a8, face: 0x9a9184, cote: 0x7d766b };
const TISSU = { dessus: 0xc08070, face: 0x9d5b4c, cote: 0x7d4539 };
const LAINE = { dessus: 0xa8442f, face: 0x8c2f22, cote: 0x6d2318 };
const VERDURE = { base: 0x5c8a3e, clair: 0x7bab55, sombre: 0x3f6630 };
const TERRE = { dessus: 0xb5714a, face: 0x93573a, cote: 0x74402a };
const LAITON = 0xd8ac52;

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
    case "cheminee": {
      // La cheminée : la source de chaleur du hall, et le point où l'œil s'arrête.
      const PIERRE = { dessus: 0xa8a096, face: 0x8b8378, cote: 0x6f6862 };
      volume(g, cx, cy, 52, PIERRE);
      volume(g, cx, cy - 52, 6, PIERRE);
      const o = (t: number, u: number) => surFace(cx, cy, "droite", t, u);
      face(g, [o(0.2, 4), o(0.8, 4), o(0.8, 30), o(0.2, 30)], 0x1d1108); // l'âtre
      const b = o(0.5, 7);
      g.fillStyle(0x8a5a2e, 1);
      g.fillRect(b.x - 10, b.y - 3, 20, 5); // les bûches
      halo(g, b.x, b.y - 6, 58);
      g.fillStyle(0xf0a93a, 1);
      g.fillTriangle(b.x - 7, b.y - 2, b.x, b.y - 22, b.x + 7, b.y - 2);
      g.fillStyle(0xf8e08e, 1);
      g.fillTriangle(b.x - 3, b.y - 2, b.x, b.y - 14, b.x + 3, b.y - 2);
      break;
    }
    case "canape": {
      // le canapé du salon : une assise, un dossier, deux coussins de laine
      volume(g, cx, cy, 18, TISSU);
      face(
        g,
        [
          p(cx - TUILE_L / 2, cy - 18),
          p(cx, cy - 18 - TUILE_H / 2),
          p(cx, cy - 18 - TUILE_H / 2 - 26),
          p(cx - TUILE_L / 2, cy - 44),
        ],
        TISSU.cote,
      );
      cube(g, cx - 14, cy - 20, 15, LAINE.dessus);
      cube(g, cx + 14, cy - 26, 15, LAINE.dessus);
      break;
    }
    case "fauteuil": {
      // le fauteuil : une assise plus haute, un dossier épais
      volume(g, cx, cy, 20, LAINE);
      face(
        g,
        [
          p(cx + TUILE_L / 2, cy - 20),
          p(cx, cy - 20 + TUILE_H / 2),
          p(cx, cy - 20 + TUILE_H / 2 - 28),
          p(cx + TUILE_L / 2, cy - 48),
        ],
        LAINE.dessus,
      );
      break;
    }
    case "table": {
      // la table basse : un plateau sombre, une tasse posée dessus
      volume(g, cx, cy, 16, BOIS_SOMBRE);
      const t = surFace(cx, cy, "droite", 0.5, 16);
      g.fillStyle(0xe3cf9f, 1);
      g.fillCircle(t.x, t.y - 3, 4);
      break;
    }
    case "lampe": {
      // la lampe sur pied : un halo chaud, et la pièce est tout de suite plus habitée
      g.fillStyle(0x6b4423, 1);
      g.fillRect(cx - 2, cy - 62, 4, 58);
      g.fillEllipse(cx, cy, 22, 8);
      halo(g, cx, cy - 56, 64);
      g.fillStyle(0xf2e0b0, 1);
      g.fillTriangle(cx - 13, cy - 52, cx + 13, cy - 52, cx + 8, cy - 74);
      g.fillTriangle(cx - 13, cy - 52, cx + 8, cy - 74, cx - 8, cy - 74);
      break;
    }
    case "bibliotheque": {
      // la bibliothèque : bois sombre, trois étagères, des livres colorés
      volume(g, cx, cy, 66, BOIS_SOMBRE);
      const teintes = [0x8c3a2a, 0x2f6b5a, 0xc9a24a, 0x4a5b8c, 0x8c2f22];
      for (const u of [22, 40, 58]) {
        const a = surFace(cx, cy, "droite", 0.06, u);
        const z = surFace(cx, cy, "droite", 0.94, u);
        g.lineStyle(2, 0x3a2415, 0.7);
        g.lineBetween(a.x, a.y, z.x, z.y);
        for (let i = 0; i < 5; i++) {
          const q = surFace(cx, cy, "droite", 0.14 + i * 0.18, u + 12);
          g.fillStyle(teintes[(i + u) % 5], 1);
          g.fillRect(q.x - 3, q.y - 9, 6, 11);
        }
      }
      break;
    }
    case "piano": {
      // le piano droit : le coin musique de la résidence commence ici
      volume(g, cx, cy, 44, BOIS_SOMBRE);
      volume(g, cx, cy - 44, 5, BOIS);
      const k = surFace(cx, cy, "droite", 0.5, 30);
      g.fillStyle(0xf2e8d4, 1);
      g.fillRect(k.x - 22, k.y - 5, 44, 10); // le clavier
      g.fillStyle(0x241a12, 1);
      for (let i = 0; i < 6; i++) g.fillRect(k.x - 20 + i * 7, k.y - 5, 3, 6);
      break;
    }
    case "arbre": {
      // un arbre en bac : de la hauteur au milieu du hall, comme sur la référence
      volume(g, cx, cy, 16, BOIS_SOMBRE);
      g.fillStyle(0x6b4423, 1);
      g.fillRect(cx - 3, cy - 78, 6, 64);
      const feuillage: Array<[number, number, number]> = [
        [0, -92, 26],
        [-18, -78, 20],
        [17, -80, 21],
        [0, -66, 22],
      ];
      for (const [dx, dy, r] of feuillage) {
        g.fillStyle(VERDURE.sombre, 1);
        g.fillCircle(cx + dx, cy + dy + 3, r);
        g.fillStyle(VERDURE.clair, 1);
        g.fillCircle(cx + dx - 2, cy + dy, r - 3);
      }
      break;
    }
    case "colis": {
      // un colis posé là, qui attend son destinataire
      cube(g, cx, cy, 22, 0xd9b183);
      g.lineStyle(2, 0x8a5a2e, 0.85);
      g.lineBetween(cx - 8, cy - 12, cx + 4, cy - 6);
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
      cadre(0.08, 0.92, 40, 88, 0x6b4423); // le cadre, bois sombre
      cadre(0.14, 0.86, 46, 82, 0xf2e6c8); // la surface, crème chaude
      m.lineStyle(2, 0x8a7350, 0.8);
      for (const h of [72, 64, 56]) {
        const a = q(0.22, h);
        const b = q(0.64, h);
        m.lineBetween(a.x, a.y, b.x, b.y);
      }
    }

    if (d.kind === "lift") {
      cadre(0.06, 0.94, 6, 94, 0xa8823f); // le cadre en laiton
      cadre(0.12, 0.48, 12, 86, 0xe8dcbc); // la porte de gauche
      cadre(0.52, 0.88, 12, 86, 0xd8c9a4); // la porte de droite
      cadre(0.40, 0.60, 70, 92, 0x3f3626); // l'afficheur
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
  g.fillStyle(0x1d1207, 0.3); // l'ombre au sol, courte et nette
  g.fillEllipse(0, 0, 26, 10);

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
