import { schema, t, type SchemaType } from "@colyseus/schema";

/** Un personnage dans le hall. Rien d'autre que ce que les autres joueurs doivent voir. */
export const Player = schema(
  {
    name: t.string().default("Invité"),
    x: t.number().default(6),
    y: t.number().default(8),
    /** "n" | "s" | "e" | "o" — dans quel sens il regarde */
    facing: t.string().default("n"),
    /** teinte de son personnage, tirée de son arrivée */
    hue: t.number().default(12),
  },
  "Player",
);
export type Player = SchemaType<typeof Player>;

/** L'état de la salle : la table des joueurs présents. */
export const HallState = schema(
  {
    players: t.map(Player),
  },
  "HallState",
);
export type HallState = SchemaType<typeof HallState>;
