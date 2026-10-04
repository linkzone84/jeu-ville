import assert from "assert";
import { type ColyseusTestServer, boot } from "@colyseus/testing";

import appConfig from "../src/app.config.js";
import type { HallState } from "../src/rooms/schema/HallState.js";

/**
 * La preuve du jalon 2 : deux joueurs se voient, et quand l'un se déplace,
 * l'autre le voit bouger. Sans cette preuve, le jeu n'existe pas.
 */
describe("hall de la résidence", () => {
  let colyseus: ColyseusTestServer<typeof appConfig>;

  before(async () => (colyseus = await boot(appConfig)));
  after(async () => colyseus.shutdown());
  beforeEach(async () => await colyseus.cleanup());

  it("deux joueurs se voient dans le hall", async () => {
    const room = await colyseus.createRoom<HallState>("hall", {});
    const alice = await colyseus.connectTo(room, { name: "Mia" });
    const bob = await colyseus.connectTo(room, { name: "Théo" });

    assert.strictEqual(room.state.players.size, 2);

    // Alice doit avoir reçu la mise à jour de l'arrivée de Théo : on attend la prochaine
    // synchronisation au lieu de la lire tout de suite (sinon on teste la latence, pas le jeu).
    await room.waitForNextPatch();
    assert.deepStrictEqual(
      [alice.state.players.size, bob.state.players.size],
      [2, 2],
      "chacun doit voir les deux joueurs",
    );

    const vus = [...bob.state.players.values()].map((p) => p.name).sort();
    assert.deepStrictEqual(vus, ["Mia", "Théo"]);
  });

  it("quand l'un se déplace, l'autre le voit bouger", async () => {
    const room = await colyseus.createRoom<HallState>("hall", {});
    const alice = await colyseus.connectTo(room, { name: "Mia" });
    const bob = await colyseus.connectTo(room, { name: "Théo" });

    const moi = alice.sessionId;
    const depart = { x: bob.state.players.get(moi)!.x, y: bob.state.players.get(moi)!.y };

    alice.send("move", { x: depart.x + 1, y: depart.y });
    await room.waitForNextPatch();

    assert.deepStrictEqual(
      { x: bob.state.players.get(moi)!.x, y: bob.state.players.get(moi)!.y },
      { x: depart.x + 1, y: depart.y },
      "le déplacement doit être visible chez l'autre joueur",
    );
  });

  it("le serveur refuse un déplacement hors du hall ou d'un coup de plusieurs cases", async () => {
    const room = await colyseus.createRoom<HallState>("hall", {});
    const alice = await colyseus.connectTo(room, { name: "Mia" });
    const moi = alice.sessionId;
    const p = () => room.state.players.get(moi)!;
    const depart = { x: p().x, y: p().y };

    alice.send("move", { x: -5, y: -5 });
    alice.send("move", { x: depart.x + 6, y: depart.y });
    await room.waitForNextPatch();

    assert.deepStrictEqual({ x: p().x, y: p().y }, depart, "aucun des deux ne doit passer");
  });

  it("un joueur qui part disparaît de la liste des autres", async () => {
    const room = await colyseus.createRoom<HallState>("hall", {});
    const alice = await colyseus.connectTo(room, { name: "Mia" });
    await colyseus.connectTo(room, { name: "Théo" });

    await alice.leave();
    await room.waitForNextPatch();

    assert.strictEqual(alice.state.players.size, 1, "il ne doit rester qu'Théo");
  });
});
