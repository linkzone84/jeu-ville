import {
  defineServer,
  defineRoom,
  monitor,
  playground,
  createRouter,
  createEndpoint,
} from "colyseus";
import express from "express";

import { HallRoom } from "./rooms/HallRoom.js";

const server = defineServer({
  rooms: {
    /** Le hall de la résidence : la première pièce du jeu. */
    hall: defineRoom(HallRoom),
  },

  routes: createRouter({
    /** Page de santé : elle sert aux vérifications et, plus tard, à la surveillance. */
    sante: createEndpoint("/api/sante", { method: "GET" }, async () => ({
      jeu: "jeu-ville",
      etat: "vivant",
      version: process.env.npm_package_version ?? "0.1.0",
    })),
  }),

  express: (app) => {
    /**
     * En production, le même serveur sert la page compilée : une seule adresse,
     * aucun souci de port ni de sécurité entre deux domaines.
     */
    app.use(express.static("dist/client"));

    if (process.env.NODE_ENV !== "production") {
      app.use("/monitor", monitor());
      app.use("/playground", playground());
    }
  },
});

export default server;

/** Nommé, lu par le greffon `colyseus/vite` (serverEntry). */
export { server };
