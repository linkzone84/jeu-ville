import { Room, type Client, type CloseCode } from "colyseus";
import { HallState, Player } from "./schema/HallState.js";
import { HALL, SPAWNS } from "../shared/hall.js";

const HUES = [8, 24, 42, 96, 140, 178, 205, 232, 262, 292, 318, 342];

/** Nettoie un pseudo venu du client : jamais vide, jamais trop long, jamais de mise en page. */
function cleanName(raw: unknown): string {
  if (typeof raw !== "string") return "";
  return raw.replace(/[\n\r\t]/g, " ").trim().slice(0, 16);
}

/**
 * Le hall de la résidence.
 * Le serveur est le seul maître de l'état : un client demande « je vais là », le serveur
 * borne la position et la renvoie à tout le monde. C'est ce qui évite la triche et les
 * désynchronisations.
 */
export class HallRoom extends Room<{ state: HallState }> {
  maxClients = 24;
  state = new HallState();

  messages = {
    move: (
      client: Client,
      data: { x?: number; y?: number; facing?: string },
    ) => {
      const player = this.state.players.get(client.sessionId);
      if (!player || !data) return;

      // une tuile à la fois, et seulement sur une case voisine : ça évite les sauts
      const nx = Math.round(Number(data.x));
      const ny = Math.round(Number(data.y));
      if (!Number.isFinite(nx) || !Number.isFinite(ny)) return;
      if (Math.abs(nx - player.x) > 1 || Math.abs(ny - player.y) > 1) return;
      if (nx < HALL.minX || nx > HALL.maxX || ny < HALL.minY || ny > HALL.maxY) return;

      if (nx > player.x) player.facing = "e";
      else if (nx < player.x) player.facing = "o";
      else if (ny > player.y) player.facing = "s";
      else if (ny < player.y) player.facing = "n";

      player.x = nx;
      player.y = ny;
    },
  };

  onJoin(client: Client, options: { name?: string } = {}) {
    const player = new Player();
    const rank = this.state.players.size;
    const [sx, sy] = SPAWNS[rank % SPAWNS.length];

    player.name = cleanName(options.name) || `Invité ${rank + 1}`;
    player.x = sx;
    player.y = sy;
    player.facing = "n";
    player.hue = HUES[rank % HUES.length];

    this.state.players.set(client.sessionId, player);
    console.log(`${player.name} entre dans le hall (${this.state.players.size} présent·e·s)`);
  }

  onLeave(client: Client, code: CloseCode) {
    this.state.players.delete(client.sessionId);
    console.log(`${client.sessionId} sort du hall (${code})`);
  }

  onDispose() {
    console.log("hall", this.roomId, "fermé");
  }
}
