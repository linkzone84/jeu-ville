import { Client, Room } from "@colyseus/sdk";
import { cli, Options } from "@colyseus/loadtest";

export async function main(options: Options) {
  const client = new Client(options.endpoint);
  const room: Room = await client.joinOrCreate(options.roomName, {
    // Un pseudo lisible plutôt qu'un numéro : on juge mieux « la salle a l'air habitée »
    // en lisant l'écran qu'en comptant des identifiants.
    name: "invite" + Math.floor(Math.random() * 9000),
  });

  console.log("joined successfully!");

  room.onMessage("message-type", (payload: any) => {
    // logic
  });

  room.onStateChange((state: any) => {
    console.log("state change:", state);
  });

  room.onLeave((code: number) => {
    console.log("left");
  });
}

cli(main);
