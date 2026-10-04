import Phaser from "phaser";
import { ColyseusSDK, Callbacks } from "@colyseus/sdk";
import type { default as server } from "../app.config.js";
import { HALL, DECOR } from "../shared/hall.js";

/* ------------------------------------------------------------------ *
 * Géométrie isométrique. Une tuile = un losange de 64 sur 32.
 * ------------------------------------------------------------------ */
const TW = 64;
const TH = 32;
let OX = 470;
let OY = 96;

const iso = (x: number, y: number): [number, number] => [
  OX + (x - y) * (TW / 2),
  OY + (x + y) * (TH / 2),
];

const tuile = (sx: number, sy: number): [number, number] => {
  const dx = (sx - OX) / (TW / 2);
  const dy = (sy - OY) / (TH / 2);
  return [Math.round((dx + dy) / 2), Math.round((dy - dx) / 2)];
};

const losange = (cx: number, cy: number, w = TW, h = TH): Phaser.Math.Vector2[] => [
  new Phaser.Math.Vector2(cx, cy - h / 2),
  new Phaser.Math.Vector2(cx + w / 2, cy),
  new Phaser.Math.Vector2(cx, cy + h / 2),
  new Phaser.Math.Vector2(cx - w / 2, cy),
];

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

/* ------------------------------------------------------------------ *
 * Le mobilier du hall : des aplats, comme la maquette.
 * ------------------------------------------------------------------ */
const MEUBLES: Record<
  string,
  { h: number; dessus: number; face: number; cote: number }
> = {
  counter: { h: 26, dessus: 0xf3e6cb, face: 0xc9a267, cote: 0xae8850 },
  mailbox: { h: 42, dessus: 0xe3e9f0, face: 0xa8bccf, cote: 0x8b9fb2 },
  board: { h: 46, dessus: 0xdfd2b2, face: 0x8d7a55, cote: 0x726349 },
  lift: { h: 86, dessus: 0xeaedf2, face: 0xaab6c4, cote: 0x8e9aa9 },
  plant: { h: 32, dessus: 0x86c46f, face: 0x5fa04d, cote: 0x4b863d },
  bench: { h: 16, dessus: 0xeed9b4, face: 0xb98b4e, cote: 0x9c7340 },
};

/** Un volume isométrique simple : deux faces et un dessus. */
function volume(g: Phaser.GameObjects.Graphics, cx: number, cy: number, h: number, m: (typeof MEUBLES)[string]) {
  g.fillStyle(m.cote, 1);
  g.fillPoints(
    [
      new Phaser.Math.Vector2(cx - TW / 2, cy - h),
      new Phaser.Math.Vector2(cx, cy - h + TH / 2),
      new Phaser.Math.Vector2(cx, cy + TH / 2),
      new Phaser.Math.Vector2(cx - TW / 2, cy),
    ],
    true,
  );
  g.fillStyle(m.face, 1);
  g.fillPoints(
    [
      new Phaser.Math.Vector2(cx + TW / 2, cy - h),
      new Phaser.Math.Vector2(cx, cy - h + TH / 2),
      new Phaser.Math.Vector2(cx, cy + TH / 2),
      new Phaser.Math.Vector2(cx + TW / 2, cy),
    ],
    true,
  );
  g.fillStyle(m.dessus, 1);
  g.fillPoints(losange(cx, cy - h), true);
}

/* ------------------------------------------------------------------ *
 * La scène : le hall.
 * ------------------------------------------------------------------ */
/** La teinte d'un personnage : stable, tirée de son numéro d'arrivée. */
const TEINTE = (hue: number): [number, number, number] => {
  const c = Phaser.Display.Color.HSVToRGB(
    (((hue % 360) + 360) % 360) / 360,
    0.45,
    0.95,
  ) as Phaser.Types.Display.ColorObject;
  return [c.r, c.g, c.b];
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
    OX = Math.round(this.scale.width / 2);
    OY = Math.max(56, Math.round((this.scale.height - ((HALL.width + HALL.height) * TH) / 2) / 2));

    this.dessinerSol();
    this.dessinerMeubles();
    this.brancherClavier();
    this.brancherClic();
    void this.rejoindre();
  }

  /** Le sol : un léger damier, et la réserve autour du hall. */
  private dessinerSol() {
    const g = this.add.graphics().setDepth(-1000);
    for (let y = 0; y < HALL.height; y++) {
      for (let x = 0; x < HALL.width; x++) {
        const [cx, cy] = iso(x, y);
        const dehors = x < HALL.minX || x > HALL.maxX || y < HALL.minY || y > HALL.maxY;
        const clair = (x + y) % 2 === 0;
        g.fillStyle(dehors ? 0xb9dff2 : clair ? 0xf6f2e8 : 0xe9e2d1, 1);
        g.fillPoints(losange(cx, cy), true);
      }
    }
  }

  private dessinerMeubles() {
    for (const d of DECOR) {
      const [cx, cy] = iso(d.x, d.y);
      const g = this.add.graphics().setDepth(cy);
      volume(g, cx, cy, MEUBLES[d.kind].h, MEUBLES[d.kind]);

      if (d.kind === "lift") {
        // les portes de l'ascenseur
        g.lineStyle(1.5, 0x6f7d8c, 0.85);
        g.lineBetween(cx + TW / 4, cy - MEUBLES.lift.h + TH / 4, cx + TW / 4, cy + TH / 4);
      }
      if (d.label) {
        this.add
          .text(cx, cy - MEUBLES[d.kind].h - 12, d.label, {
            fontFamily: "system-ui, sans-serif",
            fontSize: "11px",
            color: "#12212f",
            backgroundColor: "rgba(255,253,247,.82)",
            padding: { x: 4, y: 1 },
          })
          .setOrigin(0.5)
          .setDepth(cy + 1);
      }
    }
  }

  /* ---------------- les gens ---------------- */

  /** Une table de joueurs, telle que le SDK la renvoie. */
  private static lire(table: unknown, cb: (p: Personne, id: string) => void) {
    (table as { forEach: (f: (p: Personne, id: string) => void) => void }).forEach(cb);
  }

  private arriver(id: string, p: Personne) {
    if (this.avatars.has(id)) return;
    const [sx, sy] = iso(p.x, p.y);
    const couleur = Phaser.Display.Color.GetColor(...TEINTE(p.hue));

    const g = this.add.graphics();
    g.fillStyle(0x12212f, 0.16);
    g.fillEllipse(0, 0, 28, 13);
    g.fillStyle(couleur, 1);
    g.fillRoundedRect(-10, -30, 20, 28, 8);
    g.fillStyle(0xf1d0b0, 1);
    g.fillCircle(0, -38, 9);
    g.fillStyle(couleur, 1);
    g.fillRoundedRect(-11, -45, 22, 7, 3);

    const nom = this.add
      .text(0, -60, p.name, {
        fontFamily: "system-ui, sans-serif",
        fontSize: "12px",
        color: "#12212f",
        backgroundColor: id === this.moiId ? "#ffd98a" : "rgba(255,253,247,.9)",
        padding: { x: 5, y: 2 },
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
      i.style.background = `rgb(${TEINTE(p.hue).join(",")})`;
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
  backgroundColor: "#bfe3f7",
  scale: { mode: Phaser.Scale.RESIZE, width: "100%", height: "100%" },
  scene: [HallScene],
});

