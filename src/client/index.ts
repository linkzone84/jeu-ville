import Phaser from "phaser";
import { ColyseusSDK, Callbacks } from "@colyseus/sdk";
import type { default as server } from "../app.config.js";
import { HALL, DECOR, type Decor } from "../shared/hall.js";
import {
  TUILE_H,
  HAUTEUR_MUR,
  iso,
  tuile,
  poserOrigine,
  sol,
  murs,
  meuble,
  objetDeMur,
  personnage,
  couleursJoueur,
} from "./dessin.js";

/* ------------------------------------------------------------------ *
 * Identité du joueur : pseudo dans l'adresse, retenu pour la prochaine visite.
 * Aucun formulaire, aucun mot de passe — on joue tout de suite.
 * ------------------------------------------------------------------ */
const params = new URLSearchParams(location.search);
const pseudo = (
  params.get("pseudo") ||
  localStorage.getItem("pseudo") ||
  `Invité ${Math.floor(100 + Math.random() * 900)}`
)
  .replace(/[\n\r\t]/g, " ")
  .trim()
  .slice(0, 16);
localStorage.setItem("pseudo", pseudo);

const elPseudo = document.getElementById("pseudo")!;
const elPresence = document.getElementById("presence")!;
const elTemoin = document.getElementById("temoin")!;
const elListe = document.getElementById("liste")!;
elPseudo.textContent = pseudo;

/* ------------------------------------------------------------------ *
 * Le réseau. Le client ne décide de rien : il demande, le serveur tranche.
 * ------------------------------------------------------------------ */
const url = `${location.protocol === "https:" ? "wss" : "ws"}://${location.host}`;
const client = new ColyseusSDK<typeof server>(url);

interface Personne {
  name: string;
  x: number;
  y: number;
  facing: string;
  hue: number;
}

/** Où poser l'étiquette au-dessus de chaque meuble (en pixels). */
const HAUT_ETIQUETTE: Record<string, number> = {
  counter: 44,
  mailbox: 56,
  depot: 56,
  bench: 46,
  plant: 58,
  board: 100,
  lift: 106,
};

interface Avatar {
  conteneur: Phaser.GameObjects.Container;
  cible: Phaser.Math.Vector2;
  courant: Phaser.Math.Vector2;
}

class HallScene extends Phaser.Scene {
  private avatars = new Map<string, Avatar>();
  private moi: { x: number; y: number } | null = null;
  private salon: { send: (t: string, d: unknown) => void; sessionId: string } | null = null;
  private reconnecte = false;
  private moiId = "";

  constructor() {
    super("hall");
  }

  create() {
    // La pièce est posée au centre de ce qui reste une fois l'habillage retiré (bandeau du haut,
    // liste à droite, aide en bas), et agrandie pour ne pas flotter dans le vide.
    const pieceL = (HALL.width + HALL.height) * 32;
    const pieceH = (HALL.width + HALL.height) * (TUILE_H / 2);
    const zoom = Math.min(
      1.6,
      (this.scale.width - 96) / pieceL,
      (this.scale.height - 194) / (pieceH + HAUTEUR_MUR),
    );
    this.cameras.main.setZoom(Math.max(0.6, zoom));

    const vueL = this.scale.width / this.cameras.main.zoom;
    const vueH = this.scale.height / this.cameras.main.zoom;
    poserOrigine(
      Math.round(vueL / 2 - 32),
      Math.round((vueH - pieceH - HAUTEUR_MUR) / 2 + HAUTEUR_MUR),
    );

    const fond = this.add.graphics().setDepth(-2000);
    sol(fond);
    murs(fond);

    this.dessinerMeubles();
    this.brancherClavier();
    this.brancherClic();
    void this.rejoindre();
  }

  /** Les meubles : ceux du sol, puis ceux qui sont accrochés au mur (toujours derrière). */
  private dessinerMeubles() {
    for (const d of DECOR) {
      if (d.mur) continue;
      const [cx, cy] = iso(d.x, d.y);
      const g = this.add.graphics().setDepth(cy);
      meuble(g, d);
      this.etiquette(d, cx, cy - (HAUT_ETIQUETTE[d.kind] ?? 40), cy + 1);
    }

    for (const d of DECOR) {
      if (!d.mur) continue;
      const [cx, cy] = iso(d.x, d.y);
      const g = this.add.graphics().setDepth(-900);
      objetDeMur(g, d);
      this.etiquette(d, cx, cy - (HAUT_ETIQUETTE[d.kind] ?? 100), -880);
    }
  }

  /** Le nom du meuble, écrit sur un petit fond clair pour rester lisible. */
  private etiquette(d: Decor, x: number, y: number, profondeur: number) {
    if (!d.label) return;
    this.add
      .text(x, y, d.label, {
        fontFamily: "system-ui, sans-serif",
        fontSize: "12px",
        color: "#12212f",
        backgroundColor: "rgba(255,253,247,.86)",
        padding: { x: 5, y: 2 },
      })
      .setOrigin(0.5)
      .setDepth(profondeur);
  }

  /* ---------------- les gens ---------------- */

  /** Une table de joueurs, telle que le SDK la renvoie. */
  private static lire(table: unknown, cb: (p: Personne, id: string) => void) {
    (table as { forEach: (f: (p: Personne, id: string) => void) => void }).forEach(cb);
  }

  private arriver(id: string, p: Personne) {
    if (this.avatars.has(id)) return;
    const [sx, sy] = iso(p.x, p.y);

    const g = this.add.graphics();
    personnage(g, couleursJoueur(p.hue));

    const nom = this.add
      .text(0, -74, p.name, {
        fontFamily: "system-ui, sans-serif",
        fontSize: "13px",
        color: "#12212f",
        backgroundColor: id === this.moiId ? "#ffd98a" : "rgba(255,253,247,.92)",
        padding: { x: 6, y: 2 },
      })
      .setOrigin(0.5);

    const conteneur = this.add.container(sx, sy, [g, nom]).setDepth(sy);
    this.avatars.set(id, {
      conteneur,
      cible: new Phaser.Math.Vector2(sx, sy),
      courant: new Phaser.Math.Vector2(sx, sy),
    });
  }

  private partir(id: string) {
    const a = this.avatars.get(id);
    if (!a) return;
    a.conteneur.destroy();
    this.avatars.delete(id);
  }

  /** Ce que l'on voit des autres : position (et donc déplacement), nom, couleur. */
  private lireEtat(table: unknown) {
    const vus = new Set<string>();
    HallScene.lire(table, (p, id) => {
      vus.add(id);
      const [sx, sy] = iso(p.x, p.y);
      const a = this.avatars.get(id);
      if (a) a.cible.set(sx, sy);
      else this.arriver(id, p);
      if (id === this.moiId) this.moi = { x: p.x, y: p.y };
    });

    for (const id of [...this.avatars.keys()]) if (!vus.has(id)) this.partir(id);

    elListe.replaceChildren();
    let n = 0;
    HallScene.lire(table, (p) => {
      n += 1;
      const li = document.createElement("li");
      const i = document.createElement("i");
      i.style.background = `#${couleursJoueur(p.hue).haut.toString(16).padStart(6, "0")}`;
      li.append(i, document.createTextNode(p.name + (p.name === pseudo ? " (toi)" : "")));
      elListe.append(li);
    });
    if (n === 0) {
      const li = document.createElement("li");
      li.textContent = "personne pour l'instant";
      elListe.append(li);
    }
    elPresence.textContent =
      n > 1 ? `${n} personnes dans le hall` : "tu es seul·e dans le hall";
  }

  /* ---------------- le réseau ---------------- */

  private async rejoindre() {
    try {
      const room = await client.joinOrCreate("hall", { name: pseudo });
      this.salon = room as unknown as NonNullable<HallScene["salon"]>;
      this.moiId = room.sessionId;
      elTemoin.classList.remove("hors");

      const callbacks = Callbacks.get(room);
      callbacks.onAdd("players", (p: Personne, id: string) => this.arriver(id, p));
      callbacks.onRemove("players", (_p: Personne, id: string) => this.partir(id));

      room.onStateChange((state) => this.lireEtat(state.players));
      room.onLeave(() => this.perdreLaConnexion());
    } catch (e) {
      console.error("connexion impossible", e);
      this.perdreLaConnexion();
    }
  }

  private perdreLaConnexion() {
    elTemoin.classList.add("hors");
    elPresence.textContent = "hors ligne — on réessaie…";
    for (const id of [...this.avatars.keys()]) this.partir(id);
    this.moi = null;
    if (this.reconnecte) return;
    this.reconnecte = true;
    setTimeout(() => {
      this.reconnecte = false;
      void this.rejoindre();
    }, 3000);
  }

  /* ---------------- les mains ---------------- */

  private brancherClavier() {
    const kb = this.input.keyboard;
    if (!kb) return;
    const pas: Array<[string[], number, number]> = [
      [["keydown-UP", "keydown-Z"], 0, -1],
      [["keydown-DOWN", "keydown-S"], 0, 1],
      [["keydown-LEFT", "keydown-Q"], -1, 0],
      [["keydown-RIGHT", "keydown-D"], 1, 0],
    ];
    for (const [touches, dx, dy] of pas) {
      for (const t of touches) kb.on(t, () => this.demander(dx, dy));
    }
  }

  private brancherClic() {
    this.input.on("pointerdown", (p: Phaser.Input.Pointer) => {
      if (!this.moi) return;
      const [x, y] = tuile(p.worldX, p.worldY);
      const dx = x - this.moi.x;
      const dy = y - this.moi.y;
      if (Math.abs(dx) <= 1 && Math.abs(dy) <= 1 && (dx !== 0 || dy !== 0)) {
        this.demander(dx, dy);
      }
    });
  }

  /** On demande, on ne décide pas : le serveur borne et renvoie la position vraie. */
  private demander(dx: number, dy: number) {
    if (!this.moi || !this.salon) return;
    const x = this.moi.x + dx;
    const y = this.moi.y + dy;
    if (x < HALL.minX || x > HALL.maxX || y < HALL.minY || y > HALL.maxY) return;
    this.salon.send("move", { x, y });
  }

  update(_temps: number, delta: number) {
    const k = Math.min(1, (delta / 1000) * 9);
    for (const a of this.avatars.values()) {
      a.courant.x += (a.cible.x - a.courant.x) * k;
      a.courant.y += (a.cible.y - a.courant.y) * k;
      a.conteneur.setPosition(a.courant.x, a.courant.y);
      a.conteneur.setDepth(a.courant.y);
    }
  }
}

new Phaser.Game({
  type: Phaser.AUTO,
  parent: "game",
  backgroundColor: "#27313c",
  scale: { mode: Phaser.Scale.RESIZE, width: "100%", height: "100%" },
  scene: [HallScene],
});
